import { ApiError } from '../errors.js'

// Two CAS claims: reserve account first, then member. Permission is granted only
// after both claims succeed. A retry can finish the same reservation safely.
export async function confirmBinding(repository, accountId, memberId, adminId) {
  const user = await repository.get('authUsers', accountId)
  const member = await repository.get('members', memberId)
  if (!user || !member) throw new ApiError(404, 'BINDING_NOT_FOUND', '账号或队员不存在')
  if (!user.wechatOpenId || user.countryCode !== '86' || member.phone !== user.phone) throw new ApiError(409, 'BINDING_MISMATCH', '手机号与队员档案不一致，请先核实身份')
  await repository.mutate('authUsers', accountId, current => {
    if (current.bindingRejectedAt) throw new ApiError(409, 'BINDING_REJECTED', '该申请已被拒绝，请刷新列表')
    if ((current.memberId && current.memberId !== memberId) || (current.bindingMemberId && current.bindingMemberId !== memberId)) throw new ApiError(409, 'BINDING_CONFLICT', '该账号已绑定其他队员')
    return { ...current, bindingMemberId: memberId }
  })
  await repository.mutate('members', memberId, current => {
    if (current.phone !== user.phone) throw new ApiError(409, 'BINDING_MISMATCH', '队员资料已变化，请重新核实身份')
    if ((current.wechatAccountId && current.wechatAccountId !== accountId) || (current.wechatOpenId && current.wechatOpenId !== user.wechatOpenId)) throw new ApiError(409, 'BINDING_CONFLICT', '该队员已绑定其他微信账号')
    return { ...current, wechatOpenId: user.wechatOpenId, wechatAccountId: accountId }
  })
  await repository.mutate('authUsers', accountId, current => ({ ...current, memberId, role: current.role === 'admin' ? 'admin' : 'member', currentRole: current.currentRole === 'admin' ? 'admin' : 'member', bindingConfirmedBy: adminId, bindingConfirmedAt: new Date().toISOString() }))
  return { accountId, memberId, bindingStatus: 'bound' }
}

// Rejection is an auditable decision, never account/member deletion. A reserved
// confirmation cannot be rejected midway through its two CAS claims.
export async function rejectBinding(repository, accountId, adminId) {
  const user = await repository.mutate('authUsers', accountId, current => {
    if (!current.wechatOpenId) throw new ApiError(404, 'BINDING_NOT_FOUND', '申请不存在')
    if (current.memberId || current.bindingMemberId) throw new ApiError(409, 'BINDING_CONFLICT', '绑定已确认或正在处理中，请刷新列表')
    if (current.bindingRejectedAt) return current
    return { ...current, bindingRejectedAt: new Date().toISOString(), bindingRejectedBy: adminId }
  })
  if (!user) throw new ApiError(404, 'BINDING_NOT_FOUND', '申请不存在')
  return { accountId, bindingStatus: 'rejected' }
}
