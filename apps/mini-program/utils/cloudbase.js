const cloudbase = require('../vendor/cloudbase')
const config = require('./cloudbase-config')

let client
let pendingLogin

function getClient() {
  if (!client) {
    client = cloudbase.init({
      env: config.env,
      region: config.region,
      accessKey: config.publishableKey,
      endPointMode: 'GATEWAY',
      timeout: 20000,
      auth: { detectSessionInUrl: false }
    })
  }
  return client
}

async function ensureSession() {
  if (!pendingLogin) {
    pendingLogin = (async () => {
      const app = getClient()
      const { data, error } = await app.auth.getSession()
      if (!error && data && data.session) return app
      // 独立腾讯云环境：使用 wx.login 的 code 通过 HTTP 换取会话。
      // useWxCloud=true 会再次走原生环境关联校验，导致 INVALID_ENV。
      const login = await app.auth.signInWithOpenId({ useWxCloud: false })
      if (login.error) throw login.error
      if (!login.data || !login.data.session) throw new Error('微信登录未返回有效会话')
      return app
    })().finally(() => {
      pendingLogin = null
    })
  }
  return pendingLogin
}

module.exports = { getClient, ensureSession }
