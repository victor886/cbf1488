import express from 'express'
import { ApiError, errorHandler } from './errors.js'

const allowedStatuses = new Set(['all', 'upcoming', 'live', 'completed'])

export function createMatchesReadOnlyApp(pool, options = {}) {
  const app = express()
  const cdnBaseUrl = (options.cdnBaseUrl || process.env.CDN_BASE_URL || 'https://cdn.cbf1488.cn').replace(/\/$/, '')
  app.disable('x-powered-by')
  app.use(express.json({ limit: '32kb' }))

  app.get('/api/health', async (_req, res, next) => {
    try {
      await pool.query('SELECT 1')
      res.json({ ok: true, data: { name: 'cbf1488-api', storage: 'postgres', profile: 'public-readonly' } })
    } catch (error) {
      next(error)
    }
  })

  app.get('/api/matches', async (req, res, next) => {
    try {
      const status = String(req.query.status || 'all')
      if (!allowedStatuses.has(status)) throw new ApiError(400, 'INVALID_FILTER', '比赛状态筛选无效')
      res.json({ ok: true, data: await readMatches(pool, { status, cdnBaseUrl }) })
    } catch (error) {
      next(error)
    }
  })

  app.get('/api/matches/:matchId', async (req, res, next) => {
    try {
      const [match] = await readMatches(pool, { status: 'all', matchId: req.params.matchId, cdnBaseUrl })
      if (!match) throw new ApiError(404, 'NOT_FOUND', '比赛不存在')
      res.json({ ok: true, data: match })
    } catch (error) {
      next(error)
    }
  })

  app.get('/api/matches/:matchId/results', async (req, res, next) => {
    try {
      const { rowCount } = await pool.query('SELECT 1 FROM matches WHERE id = $1', [req.params.matchId])
      if (!rowCount) throw new ApiError(404, 'NOT_FOUND', '比赛不存在')
      res.json({ ok: true, data: { published: false, teams: [], games: [], periodScores: [] } })
    } catch (error) {
      next(error)
    }
  })

  app.get('/api/members', async (req, res, next) => {
    try {
      const keyword = String(req.query.q || req.query.keyword || '').trim()
      if (keyword.length > 80) throw new ApiError(400, 'INVALID_FILTER', '搜索内容不能超过 80 个字符')
      res.json({ ok: true, data: await readMembers(pool, { keyword, cdnBaseUrl }) })
    } catch (error) {
      next(error)
    }
  })

  app.get('/api/members/:memberId', async (req, res, next) => {
    try {
      const member = await readMember(pool, { memberId: req.params.memberId, cdnBaseUrl })
      if (!member) throw new ApiError(404, 'NOT_FOUND', '队员不存在')
      res.json({ ok: true, data: member })
    } catch (error) {
      next(error)
    }
  })

  app.use((_req, _res, next) => next(new ApiError(404, 'NOT_FOUND', '接口不存在')))
  app.use(errorHandler)
  return app
}

async function readMatches(pool, { status, matchId, cdnBaseUrl }) {
  const values = [status]
  const idCondition = matchId ? 'AND id = $2' : ''
  if (matchId) values.push(matchId)
  const { rows } = await pool.query(`
    SELECT id, title, status, start_at, end_at, signup_deadline, location,
           max_players, description
    FROM matches
    WHERE ($1 = 'all' OR status = $1) ${idCondition}
    ORDER BY CASE status WHEN 'upcoming' THEN 0 WHEN 'live' THEN 1 ELSE 2 END,
             CASE WHEN status = 'completed' THEN start_at END DESC,
             CASE WHEN status <> 'completed' THEN start_at END ASC
  `, values)
  if (!rows.length) return []

  const ids = rows.map(row => row.id)
  const [tagRows, mediaRows, signupRows] = await Promise.all([
    pool.query('SELECT match_id, tag FROM match_tags WHERE match_id = ANY($1::text[]) ORDER BY sort_order, tag', [ids]),
    pool.query(`
      SELECT mm.match_id, mm.role, mm.sort_order, ma.object_key
      FROM match_media mm
      JOIN media_assets ma ON ma.id = mm.asset_id
      WHERE mm.match_id = ANY($1::text[]) AND ma.deleted_at IS NULL
      ORDER BY mm.sort_order, mm.id
    `, [ids]),
    pool.query(`
      SELECT s.match_id, s.member_id, s.signed_at, m.name, m.number,
             m.position, avatar.object_key AS avatar_key
      FROM match_signups s
      JOIN members m ON m.id = s.member_id
      LEFT JOIN member_media mm ON mm.member_id = m.id AND mm.role = 'avatar'
      LEFT JOIN media_assets avatar ON avatar.id = mm.asset_id AND avatar.deleted_at IS NULL
      WHERE s.match_id = ANY($1::text[]) AND s.status = 'signed'
      ORDER BY s.signed_at, s.member_id
    `, [ids])
  ])

  const tagsByMatch = new Map()
  for (const row of tagRows.rows) add(tagsByMatch, row.match_id, row.tag)
  const mediaByMatch = new Map()
  for (const row of mediaRows.rows) add(mediaByMatch, row.match_id, row)
  const signupsByMatch = new Map()
  for (const row of signupRows.rows) add(signupsByMatch, row.match_id, {
    memberId: row.member_id,
    name: row.name,
    number: row.number,
    position: row.position,
    avatar: row.avatar_key ? cdnUrl(cdnBaseUrl, row.avatar_key) : '',
    signedAt: row.signed_at.toISOString()
  })

  return rows.map(row => {
    const media = mediaByMatch.get(row.id) || []
    const byRole = role => media.filter(item => item.role === role)
    const signups = signupsByMatch.get(row.id) || []
    return {
      id: row.id,
      title: row.title,
      status: row.status,
      startAt: row.start_at.toISOString(),
      endAt: row.end_at.toISOString(),
      signupDeadline: row.signup_deadline.toISOString(),
      location: row.location,
      maxPlayers: row.max_players,
      description: row.description,
      tags: tagsByMatch.get(row.id) || [],
      coverUrl: byRole('cover')[0] ? cdnUrl(cdnBaseUrl, byRole('cover')[0].object_key) : '',
      images: byRole('gallery').map(item => cdnUrl(cdnBaseUrl, item.object_key)),
      videoUrl: byRole('video')[0] ? cdnUrl(cdnBaseUrl, byRole('video')[0].object_key) : '',
      signups,
      registeredCount: signups.length,
      isSignedUp: false,
      wasCancelled: false,
      readOnlyApi: true,
      result: { published: false, teams: [], games: [], periodScores: [] }
    }
  })
}

async function readMembers(pool, { keyword, cdnBaseUrl }) {
  const { rows } = await pool.query(`
    SELECT m.id, m.name, m.number, m.position, m.bio, m.is_active,
           avatar.object_key AS avatar_key,
           COALESCE(stats.attendance, 0)::integer AS attendance,
           COALESCE(stats.games, 0)::integer AS games
    FROM members m
    LEFT JOIN LATERAL (
      SELECT object_key
      FROM member_media mm
      JOIN media_assets ma ON ma.id = mm.asset_id
      WHERE mm.member_id = m.id AND mm.role = 'avatar' AND ma.deleted_at IS NULL
      ORDER BY mm.sort_order, mm.id
      LIMIT 1
    ) avatar ON true
    LEFT JOIN LATERAL (
      SELECT count(*) FILTER (WHERE mt.status = 'completed') AS attendance,
             count(*) AS games
      FROM match_signups s
      JOIN matches mt ON mt.id = s.match_id
      WHERE s.member_id = m.id AND s.status = 'signed'
    ) stats ON true
    WHERE m.is_active = true
      AND ($1 = '' OR m.name ILIKE '%' || $1 || '%' OR m.number ILIKE '%' || $1 || '%')
    ORDER BY m.sort_order, m.number, m.id
  `, [keyword])

  return rows.map(row => ({
    id: row.id,
    name: row.name,
    number: row.number,
    position: row.position,
    avatar: row.avatar_key ? cdnUrl(cdnBaseUrl, row.avatar_key) : '',
    bio: row.bio,
    videoUrl: '',
    scoreAvg: 0,
    reboundAvg: 0,
    honors: 0,
    attendance: row.attendance,
    games: row.games
  }))
}

async function readMember(pool, { memberId, cdnBaseUrl }) {
  const { rows } = await pool.query(`
    SELECT m.id, m.name, m.number, m.position, m.bio, m.is_active,
           avatar.object_key AS avatar_key,
           video.object_key AS video_key,
           COALESCE(stats.attendance, 0)::integer AS attendance,
           COALESCE(stats.games, 0)::integer AS games
    FROM members m
    LEFT JOIN LATERAL (
      SELECT object_key
      FROM member_media mm
      JOIN media_assets ma ON ma.id = mm.asset_id
      WHERE mm.member_id = m.id AND mm.role = 'avatar' AND ma.deleted_at IS NULL
      ORDER BY mm.sort_order, mm.id
      LIMIT 1
    ) avatar ON true
    LEFT JOIN LATERAL (
      SELECT object_key
      FROM member_media mm
      JOIN media_assets ma ON ma.id = mm.asset_id
      WHERE mm.member_id = m.id AND mm.role = 'profile_video' AND ma.deleted_at IS NULL
      ORDER BY mm.sort_order, mm.id
      LIMIT 1
    ) video ON true
    LEFT JOIN LATERAL (
      SELECT count(*) FILTER (WHERE mt.status = 'completed') AS attendance,
             count(*) AS games
      FROM match_signups s
      JOIN matches mt ON mt.id = s.match_id
      WHERE s.member_id = m.id AND s.status = 'signed'
    ) stats ON true
    WHERE m.id = $1 AND m.is_active = true
  `, [memberId])
  if (!rows.length) return null

  const row = rows[0]
  const { rows: photoRows } = await pool.query(`
    SELECT mm.id, mm.title, image.object_key, thumbnail.object_key AS thumbnail_key
    FROM member_media mm
    JOIN media_assets image ON image.id = mm.asset_id AND image.deleted_at IS NULL
    LEFT JOIN media_assets thumbnail ON thumbnail.id = mm.thumbnail_asset_id AND thumbnail.deleted_at IS NULL
    WHERE mm.member_id = $1 AND mm.role = 'gallery'
    ORDER BY mm.sort_order, mm.id
  `, [memberId])

  return {
    id: row.id,
    name: row.name,
    number: row.number,
    position: row.position,
    avatar: row.avatar_key ? cdnUrl(cdnBaseUrl, row.avatar_key) : '',
    bio: row.bio,
    videoUrl: row.video_key ? cdnUrl(cdnBaseUrl, row.video_key) : '',
    scoreAvg: 0,
    reboundAvg: 0,
    honors: 0,
    attendance: row.attendance,
    games: row.games,
    attendanceLabel: '',
    attendanceStats: { month: 0, season: 0, total: row.attendance },
    photos: photoRows.map((photo, index) => ({
      id: photo.id,
      title: photo.title || `个人照片 ${index + 1}`,
      kind: 'image',
      url: cdnUrl(cdnBaseUrl, photo.object_key),
      thumbUrl: cdnUrl(cdnBaseUrl, photo.thumbnail_key || photo.object_key)
    })),
    upcomingMatches: [],
    completedMatches: []
  }
}

function add(map, key, value) {
  const values = map.get(key) || []
  values.push(value)
  map.set(key, values)
}

function cdnUrl(base, objectKey) {
  return `${base}/${objectKey.split('/').map(encodeURIComponent).join('/')}`
}
