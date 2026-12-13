import { ApiError } from '../errors.js'

// 服务端调用；微信授权码、session_key、access_token 均不返回客户端或写日志。
export function createWechatVerifier({ appId, appSecret, request = fetch }) {
  let cachedToken
  let pendingToken
  async function call(url, options = {}) {
    let response
    try { response = await request(url, { ...options, signal: AbortSignal.timeout(10000) }) }
    catch { throw new ApiError(503, 'WECHAT_UNAVAILABLE', '微信服务暂时不可用，请重试') }
    let body
    try { body = await response.json() } catch { throw new ApiError(503, 'WECHAT_UNAVAILABLE', '微信服务暂时不可用，请重试') }
    if (!response.ok || body.errcode) {
      const code = Number(body.errcode)
      if ([40029, 40163, 40013].includes(code)) throw new ApiError(400, 'WECHAT_CODE_INVALID', '授权已失效，请重新点击登录')
      throw new ApiError(503, 'WECHAT_UNAVAILABLE', '微信身份验证暂不可用，请稍后重试')
    }
    return body
  }
  async function token() {
    if (cachedToken && cachedToken.until > Date.now()) return cachedToken.value
    if (!pendingToken) pendingToken = call('https://api.weixin.qq.com/cgi-bin/stable_token', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ grant_type: 'client_credential', appid: appId, secret: appSecret })
    }).then(data => {
      if (!data.access_token) throw new ApiError(503, 'WECHAT_UNAVAILABLE', '微信身份验证暂不可用')
      cachedToken = { value: data.access_token, until: Date.now() + Math.max(0, Number(data.expires_in || 0) - 120) * 1000 }
      return cachedToken.value
    }).finally(() => { pendingToken = null })
    return pendingToken
  }
  return async ({ loginCode, phoneCode }) => {
    if (!appId || !appSecret) throw new ApiError(503, 'WECHAT_AUTH_NOT_CONFIGURED', '手机号登录暂不可用，请稍后重试')
    for (const value of [loginCode, phoneCode]) if (typeof value !== 'string' || !/^[a-zA-Z0-9_-]{1,256}$/.test(value)) {
      throw new ApiError(400, 'INVALID_CODE', '请重新进行微信手机号授权')
    }
    const query = new URLSearchParams({ appid: appId, secret: appSecret, js_code: loginCode, grant_type: 'authorization_code' })
    const identity = await call(`https://api.weixin.qq.com/sns/jscode2session?${query}`)
    if (!identity.openid) throw new ApiError(400, 'INVALID_IDENTITY', '微信身份验证失败，请重试')
    const accessToken = await token()
    const result = await call(`https://api.weixin.qq.com/wxa/business/getuserphonenumber?access_token=${encodeURIComponent(accessToken)}`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      // 官方支持 openid 校验授权码归属，避免将另一人的手机号绑定到当前账号。
      body: JSON.stringify({ code: phoneCode, openid: identity.openid })
    })
    const phone = result.phone_info
    if (phone?.watermark?.appid !== appId || !/^\d{5,20}$/.test(phone?.purePhoneNumber || '') || !/^\d{1,4}$/.test(phone?.countryCode || '')) {
      throw new ApiError(400, 'INVALID_PHONE_IDENTITY', '手机号验证失败，请重新授权')
    }
    return { openId: identity.openid, phone: phone.purePhoneNumber, countryCode: phone.countryCode }
  }
}
