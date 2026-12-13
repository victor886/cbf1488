const KEY = 'cbf1488.business-session'
let account = null
let token = ''
let pending
let generation = 0
let switching
function clear() {
  generation += 1
  account = null
  token = ''
  pending = null
  wx.removeStorageSync(KEY)
}
function invalidate(expectedToken) { if (getToken() === expectedToken) clear() }
function save(result) {
  if (!result?.token || !result?.user) throw new Error('登录未完成，请重试')
  generation += 1
  pending = null
  token = result.token
  account = result.user
  wx.setStorageSync(KEY, { token })
  return account
}
async function restore() {
  if (switching) return switching
  token = getToken()
  if (!token) return null
  if (!pending) {
    const version = generation
    const requestToken = token
    const request = require('./cloud-api').account(requestToken).then(result => {
      if (version !== generation) return account
      const { refreshedToken, ...user } = result
      account = user
      if (refreshedToken) {
        token = refreshedToken
        wx.setStorageSync(KEY, { token })
      }
      return account
    }).catch(error => {
      if (version !== generation) return account
      if (error.code === 'UNAUTHENTICATED' || error.code === 'INVALID_SESSION') clear()
      throw error
    }).finally(() => { if (pending === request) pending = null })
    pending = request
  }
  return pending
}
async function login(phoneCode) {
  const version = generation
  const identity = await new Promise((resolve, reject) => wx.login({ success: resolve, fail: () => reject(new Error('微信登录失败，请重试')) }))
  if (!identity.code) throw new Error('微信登录失败，请重试')
  const result = await require('./cloud-api').wechatLogin({ phoneCode, loginCode: identity.code, consentVersion: '2026-11-18' })
  if (generation !== version) throw new Error('登录状态已变更，请重试')
  return save(result)
}
async function switchRole(role) {
  if (switching) return switching
  const version = ++generation
  pending = null
  const request = require('./cloud-api').switchRole(role).then(result => {
    if (generation !== version) throw new Error('登录状态已变更，请重试')
    return save(result)
  }).finally(() => { if (switching === request) switching = null })
  switching = request
  return request
}
function getToken() { const saved = wx.getStorageSync(KEY); return token || (saved && typeof saved.token === 'string' ? saved.token : '') || '' }
module.exports = { login, restore, switchRole, clear, invalidate, getToken, current: () => account }
