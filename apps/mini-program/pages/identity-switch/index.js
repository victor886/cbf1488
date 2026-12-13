const session = require('../../utils/session')
const { layout, back } = require('../../utils/layout')
const assets = require('../../utils/design-assets')
const labels = { admin: '队务', member: '队员', visitor: '球友' }
Page({
 data: { layout:'', backIcon:assets['103-762'].imgArrowLeft, roles:[], currentLabel:'球友', loading:true, busy:false, error:'', pending:false },
 onLoad() { this.alive = true; this.setData({layout:layout()}); this.load() },
 onUnload() { this.alive = false },
 async load() {
  this.setData({loading:true,error:''})
  try {
   const account = await session.restore()
   if (!this.alive) return
   if (!account) { wx.redirectTo({url:'/pages/login/index'}); return }
   const available = account.availableRoles || [account.role]
   this.setData({loading:false,pending:account.bindingStatus==='pending',currentLabel:labels[account.currentRole || account.role],roles:available.map(role => ({role,title:labels[role],current:role===(account.currentRole || account.role),icon:role==='admin'?assets['8-138'].imgHeroUiNativeKitSettingsIcon:assets['8-138'].imgHeroUiIconPersonKitVector,description:role==='admin'?'确认队员绑定，查看队伍与比赛概况':role==='member'?'报名比赛，查看缴费、出勤和个人荣誉':'浏览活动、队员及出勤榜'}))})
  } catch(error) { if(this.alive)this.setData({loading:false,error:error.message}) }
 },
 async chooseRole(e) {
  if (this.data.busy) return
  const role = this.data.roles.find(item=>item.role===e.currentTarget.dataset.role)
  if (!role) return
  if (role.current) { this.goBack(); return }
  this.setData({busy:true,error:''})
  try {
   await session.switchRole(role.role)
   if (!this.alive) return
   await new Promise((resolve,reject)=>wx.switchTab({url:'/pages/profile/index',success:resolve,fail:reject}))
  } catch(error) { if(this.alive)this.setData({busy:false,error:error.message}) }
 },
 retry() { this.load() },
 goBack() { if(!this.data.busy)back() }, stop() {}
})
