import { confirmBinding, rejectBinding } from '../auth/binding.js'
import { Router } from 'express'
import crypto from 'node:crypto'
import { deleteMedia, uploadMedia } from '../storage/cloudbase-media.js'
import multer from 'multer'
import { requireAdmin } from '../middleware/auth.js'
import { config } from '../config.js'
import { ApiError } from '../errors.js'
import { id, notFound, route } from './helpers.js'

const validDate = value => typeof value === 'string' && Number.isFinite(new Date(value).getTime())

export function createAdminRouter(repository) {
  const router = Router()
  router.use(requireAdmin)
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 24 * 1024 * 1024, files: 1 },
    fileFilter(_req, file, done) {
      const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/quicktime']
      done(allowed.includes(file.mimetype) ? null : new ApiError(400, 'UNSUPPORTED_FILE', '仅支持 JPG、PNG、WebP 图片和 MP4 视频'), allowed.includes(file.mimetype))
    }
  })

  const uploadPrefix = req => 'match-drafts/' + crypto.createHash('sha256').update(req.auth.accountId || req.auth.id).digest('hex').slice(0, 24)

  router.delete('/uploads', route(async (req, res) => {
    const url = req.body?.url
    const prefix = `https://${config.cloudbaseEnvId}.api.tcloudbasegateway.com/v1/storages/object/cbf1488-media/${uploadPrefix(req)}/`
    if (typeof url !== 'string' || !url.startsWith(prefix) || !/^[a-f0-9-]+\.(jpg|png|webp|gif|mp4|mov)$/.test(url.slice(prefix.length))) throw new ApiError(403, 'FORBIDDEN', '只能移除自己上传的未发布媒体')
    const matches = await repository.list('matches')
    if (matches.some(match => match.coverUrl === url || match.videoUrl === url || match.images?.includes(url))) throw new ApiError(409, 'MEDIA_IN_USE', '已发布比赛使用的媒体不可移除')
    await deleteMedia(url)
    res.json({ ok: true, data: { deleted: true } })
  }))

  router.post('/uploads', upload.single('file'), route(async (req, res) => {
    res.status(201).json({ ok: true, data: await uploadMedia(req.file, uploadPrefix(req)) })
  }))

  router.get('/dashboard', route(async (_req, res) => {
    const [members, matches, charges] = await Promise.all([repository.list('members'), repository.list('matches'), repository.list('charges')])
    const memberNames = new Map(members.map(member => [member.id, member.name]))
    res.json({ ok: true, data: {
      memberCount: members.length,
      upcomingMatches: matches.filter(match => match.status === 'upcoming').length,
      liveMatches: matches.filter(match => match.status === 'live').length,
      recentMatches: matches.filter(match => match.status !== 'completed').sort((a, b) => new Date(a.startAt) - new Date(b.startAt)).slice(0, 5),
      recentCharges: charges.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5).map(charge => ({ ...charge, memberName: memberNames.get(charge.memberId) || '队员' }))
    } })
  }))

  router.get('/bindings', route(async (_req, res) => {
    const [users, members] = await Promise.all([repository.list('authUsers'), repository.list('members')])
    res.setHeader('cache-control', 'no-store')
    res.json({ ok: true, data: users.filter(user => user.wechatOpenId && !user.memberId && !user.bindingRejectedAt).map(user => {
      const candidates = members.filter(member => user.countryCode === '86' && member.phone === user.phone && (!member.wechatAccountId || member.wechatAccountId === user.id) && (!member.wechatOpenId || member.wechatOpenId === user.wechatOpenId))
      return { accountId: user.id, name: candidates.length === 1 ? candidates[0].name : user.name || '微信用户', number: candidates.length === 1 ? candidates[0].number || '' : '', phone: user.phone?.replace(/^(\d{3})\d+(\d{4})$/, '$1 **** $2') || '', memberId: candidates.length === 1 ? candidates[0].id : null, memberName: candidates.length === 1 ? candidates[0].name : '', requestedAt: user.consentAt }
    }) })
  }))

  router.post('/bindings/:accountId/reject', route(async (req, res) => {
    res.json({ ok: true, data: await rejectBinding(repository, req.params.accountId, req.auth.accountId || req.auth.id) })
  }))

  router.post('/bindings/:accountId', route(async (req, res) => {
    if (typeof req.body?.memberId !== 'string') throw new ApiError(400, 'INVALID_BINDING', '手机号未匹配，无法确认')
    res.json({ ok: true, data: await confirmBinding(repository, req.params.accountId, req.body.memberId, req.auth.accountId || req.auth.id) })
  }))

  router.post('/matches', route(async (req, res) => {
    const { title, startAt, endAt, signupDeadline, location, maxPlayers, description = '', coverUrl = '', images = [], videoUrl = '', tags = [] } = req.body || {}
    if (typeof title !== 'string' || typeof location !== 'string' || title.length > 80 || location.length > 200 || typeof description !== 'string' || description.length > 2000 || !title?.trim() || !validDate(startAt) || !validDate(endAt) || !validDate(signupDeadline) || !location?.trim() || !Number.isInteger(Number(maxPlayers)) || Number(maxPlayers) < 2 || Number(maxPlayers) > 500) {
      throw new ApiError(400, 'INVALID_MATCH', '请填写比赛名称、时间、地点和有效人数')
    }
    if (new Date(endAt) <= new Date(startAt)) throw new ApiError(400, 'INVALID_MATCH_TIME', '结束时间必须晚于开始时间')
    if (new Date(signupDeadline) > new Date(startAt)) throw new ApiError(400, 'INVALID_SIGNUP_DEADLINE', '报名截止时间不能晚于比赛开始时间')
    if (new Date(startAt).getTime() <= Date.now() || new Date(signupDeadline).getTime() <= Date.now()) throw new ApiError(400, 'INVALID_MATCH_TIME', '比赛开始和报名截止时间必须晚于当前时间')
    const requestId = req.body.requestId
    if (requestId !== undefined && (typeof requestId !== 'string' || !/^[a-zA-Z0-9_-]{10,80}$/.test(requestId))) throw new ApiError(400, 'INVALID_REQUEST_ID', '发布请求无效')
    const matchId = requestId ? 'match_' + crypto.createHash('sha256').update((req.auth.accountId || req.auth.id) + ':' + requestId).digest('hex').slice(0, 32) : id('match')
    const existing = requestId ? await repository.get('matches', matchId) : null
    if (existing) return res.status(201).json({ ok: true, data: existing })
    const match = {
      id: matchId, title: title.trim(), status: 'upcoming', startAt, endAt, signupDeadline,
      location: location.trim(), maxPlayers: Number(maxPlayers), description: String(description).trim(),
      tags: Array.isArray(tags) ? tags.slice(0, 8).map(tag => String(tag).trim()).filter(Boolean) : [],
      coverUrl: String(coverUrl), images: Array.isArray(images) ? images.slice(0, 9) : [], videoUrl: String(videoUrl),
      signups: [], result: { published: false, teams: [] }, createdAt: new Date().toISOString()
    }
    try { await repository.insert('matches', match) } catch (error) {
      const existing = requestId ? await repository.get('matches', matchId) : null
      if (existing) return res.status(201).json({ ok: true, data: existing })
      throw error
    }
    res.status(201).json({ ok: true, data: match })
  }))

  router.patch('/matches/:matchId', route(async (req, res) => {
    const { status, result } = req.body || {}
    if (!['upcoming', 'live', 'completed'].includes(status)) throw new ApiError(400, 'INVALID_STATUS', '比赛状态无效')
    if (result !== undefined && (typeof result !== 'object' || result === null || !Array.isArray(result.teams) || !Array.isArray(result.games || []))) throw new ApiError(400, 'INVALID_RESULT', '比赛结果格式无效')
    const updated = await repository.mutate('matches', req.params.matchId, match => {
      const order = {upcoming:0,live:1,completed:2}
      if (order[status] < order[match.status]) throw new ApiError(409, 'INVALID_TRANSITION', '不能将比赛恢复为之前的状态')
      if (result?.published && status !== 'completed') throw new ApiError(409, 'RESULT_NOT_READY', '比赛结束后才能公布结果')
      return {...match,status,...(result === undefined ? {} : {result}),updatedAt:new Date().toISOString()}
    })
    if (!updated) throw notFound('比赛')
    res.json({ok:true,data:updated})
  }))

  router.post('/members', route(async (req,res)=>{
    const {name,phone,number='',position='新队员'}=req.body||{}
    if(typeof name!=='string'||!name.trim()||typeof phone!=='string'||!/^1[3-9]\d{9}$/.test(phone))throw new ApiError(400,'INVALID_MEMBER','请填写姓名和有效手机号')
    if((await repository.list('members')).some(m=>m.phone===phone))throw new ApiError(409,'PHONE_EXISTS','该手机号已建档')
    const member={id:id('m'),name:name.trim().slice(0,30),phone,number:String(number).slice(0,3),position:String(position).slice(0,20),joinedAt:new Date().toISOString().slice(0,10),avatar:'',videoUrl:'',balance:0,spentAmount:0,honors:0}
    await repository.insert('members',member)
    res.status(201).json({ok:true,data:member})
  }))

  router.patch('/members/:memberId', route(async (req, res) => {
    const allowed = ['name', 'number', 'position', 'phone', 'bio', 'avatar', 'videoUrl', 'balance']
    const changes = Object.fromEntries(Object.entries(req.body || {}).filter(([key]) => allowed.includes(key)))
    if (!Object.keys(changes).length) throw new ApiError(400, 'EMPTY_UPDATE', '没有可保存的资料')
    if (changes.name !== undefined && !String(changes.name).trim()) throw new ApiError(400, 'INVALID_NAME', '队员姓名不能为空')
    if (changes.name !== undefined) changes.name = String(changes.name).trim()
    if (changes.balance !== undefined) {
      changes.balance = Number(changes.balance)
      if (!Number.isFinite(changes.balance) || changes.balance < 0) throw new ApiError(400, 'INVALID_BALANCE', '账户余额不能小于 0')
    }
    const updated = await repository.mutate('members', req.params.memberId, member => ({ ...member, ...changes, updatedAt: new Date().toISOString() }))
    if (!updated) throw notFound('队员')
    res.json({ ok: true, data: updated })
  }))

  router.get('/charges', route(async (req, res) => {
    const [charges, members] = await Promise.all([repository.list('charges'), repository.list('members')])
    const memberMap = new Map(members.map(member => [member.id, member]))
    const filtered = charges
      .filter(charge => !req.query.memberId || charge.memberId === req.query.memberId)
      .sort((a, b) => b.date.localeCompare(a.date))
      .map(charge => ({ ...charge, memberName: memberMap.get(charge.memberId)?.name || '队员' }))
    res.json({ ok: true, data: filtered })
  }))

  router.post('/charges', route(async (req, res) => {
    const { memberId, amount, date, note = '' } = req.body || {}
    const number = Number(amount)
    if (!memberId || !Number.isFinite(number) || number <= 0 || !validDate(date)) throw new ApiError(400, 'INVALID_CHARGE', '请选择队员并填写有效金额和日期')
    const member = await repository.get('members', memberId)
    if (!member) throw notFound('队员')
    const charge = { id: id('charge'), memberId, amount: number, date: new Date(date).toISOString().slice(0, 10), note: String(note).trim(), createdAt: new Date().toISOString() }
    await repository.mutate('members', memberId, current => ({ ...current, balance: Number(current.balance || 0) + number }))
    await repository.insert('charges', charge)
    res.status(201).json({ ok: true, data: { ...charge, memberName: member.name } })
  }))

  return router
}
