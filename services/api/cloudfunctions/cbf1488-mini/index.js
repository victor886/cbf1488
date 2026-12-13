const DEFAULT_API_BASE_URL = 'https://huge-ocelot-d9gufllb9595dcbcc-1527687074.ap-shanghai.app.tcloudbase.com/api'
const ALLOWED_STATUSES = new Set(['all', 'upcoming', 'live', 'completed'])
const ALLOWED_PERIODS = new Set(['month', 'season', 'all'])

function identifier(value) {
  const result = String(value || '')
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(result)) throw new Error('请求参数无效')
  return encodeURIComponent(result)
}

function buildPath(event = {}) {
  const action = String(event.action || '')
  const query = new URLSearchParams()
  if (action === 'createMatch') return '/admin/matches'
  if (action === 'discardMedia') return '/admin/uploads'
  if (action === 'switchRole') return '/auth/switch-role'
  if (action === 'teamCharges') return '/admin/charges'
  if (action === 'teamDashboard') return '/admin/dashboard'
  if (action === 'pendingBindings') return '/admin/bindings'
  if (action === 'rejectBinding') return `/admin/bindings/${identifier(event.accountId)}/reject`
  if (action === 'confirmBinding') return `/admin/bindings/${identifier(event.accountId)}`
  if (action === 'wechatLogin') return '/auth/wechat'
  if (action === 'signup') return `/matches/${identifier(event.id)}/signups`
  if (action === 'cancelSignup') return `/matches/${identifier(event.id)}/signups/me`
  if (action === 'records') return '/me/records'
  if (action === 'account') return '/auth/me'
  if (action === 'health') return '/health'
  if (action === 'matches') {
    const status = String(event.status || 'all')
    if (!ALLOWED_STATUSES.has(status)) throw new Error('比赛状态筛选无效')
    query.set('status', status)
    return `/matches?${query.toString()}`
  }
  if (action === 'match') return `/matches/${identifier(event.id)}`
  if (action === 'matchResults') return `/matches/${identifier(event.id)}/results`
  if (action === 'members') {
    query.set('q', String(event.keyword || '').slice(0, 80))
    return `/members?${query.toString()}`
  }
  if (action === 'member') return `/members/${identifier(event.id)}`
  if (action === 'leaderboard') {
    const period = String(event.period || 'season')
    if (!ALLOWED_PERIODS.has(period)) throw new Error('出勤统计范围无效')
    query.set('period', period)
    if (event.season) query.set('season', String(event.season).slice(0, 24))
    return `/leaderboard?${query.toString()}`
  }
  throw new Error('不支持的云函数操作')
}

exports.main = async event => {
  const baseUrl = process.env.API_BASE_URL || DEFAULT_API_BASE_URL
  const path = buildPath(event)
  const response = await fetch(`${baseUrl.replace(/\/$/, '')}${path}`, {
    method: ['createMatch', 'wechatLogin', 'switchRole', 'confirmBinding', 'rejectBinding', 'signup'].includes(event.action) ? 'POST' : ['cancelSignup','discardMedia'].includes(event.action) ? 'DELETE' : 'GET',
    headers: { accept: 'application/json', 'content-type': 'application/json', ...(event.action !== 'wechatLogin' && typeof event.token === 'string' && event.token.length < 2048 ? { authorization: `Bearer ${event.token}` } : {}) },
    ...(event.action === 'createMatch' ? { body: JSON.stringify(event.match || {}) } : {}),
    ...(event.action === 'discardMedia' ? { body: JSON.stringify({ url: event.url }) } : {}),
    ...(event.action === 'switchRole' ? { body: JSON.stringify({ role: event.role }) } : {}),
    ...(event.action === 'confirmBinding' ? { body: JSON.stringify({ memberId: event.memberId }) } : {}),
    ...(event.action === 'wechatLogin' ? { body: JSON.stringify({ loginCode: event.loginCode, phoneCode: event.phoneCode, consentVersion: event.consentVersion }) } : {}),
    signal: AbortSignal.timeout(15000)
  })
  const raw = await response.text()
  let payload
  try {
    payload = raw ? JSON.parse(raw) : {}
  } catch {
    throw new Error('业务服务返回了无法识别的数据')
  }
  if (!response.ok || payload?.ok !== true) {
    return {
      ok: false,
      error: {
        code: payload?.error?.code || 'API_ERROR',
        message: payload?.error?.message || '云服务暂时不可用'
      }
    }
  }
  return payload
}
