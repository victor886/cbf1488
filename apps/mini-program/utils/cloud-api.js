const FUNCTION_NAME = 'cbf1488-mini'
const apiConfig = require('./api-config')

function readApi(path) {
  return new Promise((resolve, reject) => wx.request({
    url: apiConfig.baseUrl + '/api' + path,
    method: 'GET',
    timeout: 15000,
    success(response) {
      const payload = response.data
      if (response.statusCode >= 200 && response.statusCode < 300 && payload?.ok === true) {
        resolve(payload.data)
        return
      }
      const error = new Error(payload?.error?.message || '读取比赛信息失败，请稍后重试')
      error.code = payload?.error?.code || 'API_REQUEST_FAILED'
      reject(error)
    },
    fail() {
      reject(new Error('连接比赛 API 失败，请检查网络或小程序合法域名设置'))
    }
  }))
}

function readOnly(action, path, params) {
  const preview = require('./design-preview')
  if (preview.enabled()) return Promise.resolve().then(() => preview.read(action, params))
  return readApi(path)
}

async function invoke(action, params = {}) {
  const preview = require('./design-preview')
  if (preview.enabled()) return Promise.resolve().then(() => preview.read(action, params))
  if (!getApp().globalData.cloudReady) throw new Error('云服务尚未初始化，请重新打开小程序')
  const requestToken = params.token || require('./session').getToken()
  try {
    const app = await require('./cloudbase').ensureSession()
    const response = await app.callFunction({ name: FUNCTION_NAME, data: { ...params, token:requestToken, action } })
    let payload = response.result
    if (typeof payload === 'string') payload = JSON.parse(payload)
    if (!payload || payload.ok !== true) {
      const failure = new Error(payload && payload.error && payload.error.message || '云服务暂时不可用')
      failure.business = true
      failure.code = payload && payload.error && payload.error.code
      throw failure
    }
    return payload.data
  } catch (error) {
    const code = String(error.code || error.errorCode || '')
    // 只记录错误分类，不输出会话、认证响应或平台上下文。
    console.warn('[CBF1488] 云请求失败', action, code)
    if (error.business && error.code && /^[A-Z_]+$/.test(error.code)) { if(['UNAUTHENTICATED','INVALID_SESSION'].includes(error.code)) require('./session').invalidate(requestToken);throw error }
    const message = String(error.message || '')
    if (/domain list|合法域名/i.test(message)) throw new Error('云服务域名尚未配置，请联系管理员')
    if (/provider|identity source|身份源/i.test(message)) throw new Error('微信身份服务暂不可用，请稍后重试')
    if (/timeout|network|request:fail/i.test(message)) throw new Error('连接云服务失败，请检查网络后重试')
    throw new Error('暂时无法获取数据，请稍后重试')
  }
}

module.exports = {
  createMatch: match => invoke('createMatch', { match }),
  discardMedia: url => invoke('discardMedia', { url }),
  switchRole: role => invoke('switchRole', { role }),
  teamCharges: () => invoke('teamCharges'),
  teamDashboard: () => invoke('teamDashboard'),
  pendingBindings: () => invoke('pendingBindings'),
  rejectBinding: accountId => invoke('rejectBinding', { accountId }),
  confirmBinding: (accountId, memberId) => invoke('confirmBinding', { accountId, memberId }),
  signup: id => invoke('signup',{id}),
  cancelSignup: id => invoke('cancelSignup',{id}),
  records: () => invoke('records'),
  wechatLogin: params => invoke('wechatLogin', params),
  account: token => invoke('account', { token }),
  health: () => invoke('health'),
  matches: status => readOnly('matches', '/matches?status=' + encodeURIComponent(status || 'all'), { status }),
  match: id => readOnly('match', '/matches/' + encodeURIComponent(id), { id }),
  members: keyword => readOnly('members', '/members?q=' + encodeURIComponent(keyword || ''), { keyword }),
  member: id => readOnly('member', '/members/' + encodeURIComponent(id), { id }),
  leaderboard: (period, season) => invoke('leaderboard', { period, ...(season ? { season } : {}) }),
  matchResults: id => readOnly('matchResults', '/matches/' + encodeURIComponent(id) + '/results', { id })
}
