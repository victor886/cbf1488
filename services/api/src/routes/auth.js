import crypto from 'node:crypto'
import { roleMetadata } from '../auth/roles.js'
import { createWechatVerifier } from '../auth/wechat.js'
import { Router } from 'express'
import { config } from '../config.js'
import { createToken } from '../auth/token.js'
import { requireUser } from '../middleware/auth.js'
import { ApiError } from '../errors.js'
import { route } from './helpers.js'

export function createAuthRouter(repository, verifyWechat = createWechatVerifier({ appId: process.env.WECHAT_APP_ID, appSecret: process.env.WECHAT_APP_SECRET })) {
  const router = Router()

  router.post('/dev-login', route(async (req, res) => {
    if (config.env === 'production') throw new ApiError(404, 'NOT_FOUND', '接口不存在')
    const role = req.body?.role === 'admin' ? 'admin' : 'member'
    const userId = role === 'admin' ? 'admin_001' : (req.body?.memberId || 'm_chen')
    const user = await repository.get('authUsers', userId)
    if (!user || user.role !== role) throw new ApiError(400, 'INVALID_DEMO_USER', '演示账号不存在')
    const member = user.memberId ? await repository.get('members', user.memberId) : null
    const token = createToken(user, config.tokenSecret)
    res.json({ ok: true, data: { token, user: { id: user.id, role: user.role, name: member?.name || user.name, avatar: member?.avatar || '' } } })
  }))

  router.post('/wechat', route(async (req, res) => {
    if (req.body?.consentVersion !== '2026-11-18') throw new ApiError(400, 'CONSENT_REQUIRED', '请阅读并同意用户协议与隐私政策')
    const identity = await verifyWechat(req.body || {})
    const id = 'wx_' + crypto.createHash('sha256').update(identity.openId).digest('hex').slice(0, 40)
    let user = await repository.get('authUsers', id)
    if (!user) {
      const record = { id, role: 'visitor', memberId: null, wechatOpenId: identity.openId, phone: identity.phone, countryCode: identity.countryCode, consentVersion: req.body.consentVersion, consentAt: new Date().toISOString() }
      try { await repository.insert('authUsers', record); user = record } catch (error) {
        user = await repository.get('authUsers', id)
        if (!user) throw error
      }
    }
    // 手机号验证只用于登录；队员绑定必须由队务显式确认。
    // 不自动创建队员，不授予管理员权限。
    const member = user.memberId ? await repository.get('members', user.memberId) : null
    res.setHeader('cache-control', 'no-store')
    res.json({ ok: true, data: { token: createToken(user, config.tokenSecret), user: await accountView(repository, user, member) } })
  }))

  router.post('/switch-role', requireUser, route(async (req, res) => {
    const target = req.body?.role
    const user = await repository.mutate('authUsers', req.auth.accountId || req.auth.id, current => {
      if (!roleMetadata(current).availableRoles.includes(target)) throw new ApiError(403, 'ROLE_NOT_AVAILABLE', '尚未获得该身份，请联系队务确认')
      return { ...current, currentRole: target }
    })
    if (!user) throw new ApiError(401, 'INVALID_SESSION', '登录已失效，请重新登录')
    const member = user.memberId ? await repository.get('members', user.memberId) : null
    res.setHeader('cache-control', 'no-store')
    res.json({ ok: true, data: { token: createToken(user, config.tokenSecret), user: await accountView(repository, user, member) } })
  }))

  router.get('/me', requireUser, route(async (req, res) => {
    const user = await repository.get('authUsers', req.auth.accountId || req.auth.id)
    if (!user) throw new ApiError(401, 'INVALID_SESSION', '登录已失效，请重新登录')
    const member = user.memberId ? await repository.get('members', user.memberId) : null
    res.setHeader('cache-control', 'no-store')
    res.json({ ok: true, data: { ...await accountView(repository, user, member), refreshedToken: createToken(user, config.tokenSecret) } })
  }))

  return router
}

async function accountView(repository, user, member) {
  const matches = member ? await repository.list('matches') : []
  const attendance = member ? matches.filter(m => m.status === 'completed' && m.signups?.some(s => s.memberId === member.id)).length : null
  const earnedHonors = member ? matches.filter(m => m.status === 'completed' && m.result?.published && m.result.teams?.some(t => t.name === m.result.champion && t.players?.some(p => p.memberId === member.id))).length : 0
  return { id: user.id, ...roleMetadata(user), memberId: member?.id || null, bindingStatus: member ? 'bound' : user.bindingRejectedAt ? 'rejected' : 'pending', name: member?.name || user.name || '篮球爱好者', avatar: member?.avatar || '', number: member?.number || '', position: member?.position || '', identity: member ? '社区球员' : '待绑定队员', phone: user.phone ? user.phone.replace(/^(\d{3})\d+(\d{4})$/, '$1 **** $2') : '', attendance, spent: member ? Number(member.spentAmount || 0) : null, honors: member ? Math.max(Number(member.honors || 0),earnedHonors) : null }
}
