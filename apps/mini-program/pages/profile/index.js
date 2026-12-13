const allAssets = require('../../utils/design-assets')
const assets = allAssets['103-738']
const session = require('../../utils/session')
const api = require('../../utils/cloud-api')
const {layout} = require('../../utils/layout')
Page({
 data: {layout:'',assets,signedAssets:allAssets['8-138'],account:null,accountStats:[],stats:['累计出勤','累计消费','获奖次数'],isTeam:false,canSwitch:false,roleLabel:'',teamLoading:false,teamError:'',bindings:[],actions:[{label:'缴费记录',icon:assets.imgIcon2},{label:'出勤记录',icon:assets.imgIcon1},{label:'我的荣誉',icon:assets.imgSvg},{label:'我的相册',icon:assets.imgIcon}]},
 onLoad() { this.setData({layout:layout()}) },
 onHide() { this.viewVersion=(this.viewVersion||0)+1 },
 async onShow() {
  const version=this.viewVersion=(this.viewVersion||0)+1
  const preview=getApp().globalData.designPreview
  this.showAccount(preview?getApp().globalData.previewAccount:session.current())
  if(preview)return
  try {
   const account=await session.restore()
   if(version!==this.viewVersion)return
   this.showAccount(account)
   if(account?.role==='admin')await this.loadTeam(version)
  } catch(error) {
   if(version!==this.viewVersion)return
   this.showAccount(session.current())
   if(!['UNAUTHENTICATED','INVALID_SESSION'].includes(error.code))wx.showToast({title:'暂时无法更新账号，请稍后重试',icon:'none'})
  }
 },
 showAccount(account) {
  if(account)account={...account,initial:(account.name||'队员').slice(0,1),avatar:require('../../utils/presentation').media(account.avatar)}
  const isTeam=account?.role==='admin'
  this.setData({account:account||null,isTeam,canSwitch:(account?.availableRoles||[]).length>1,roleLabel:isTeam?'队务':account?.bindingStatus==='bound'?'队员':'球友',stats:['累计出勤','累计消费','获奖次数'],accountStats:account?[account.attendance??'--',account.spent==null?'--':'¥'+account.spent,account.honors??'--']:[],bindings:[],teamError:''})
  const tab=this.getTabBar&&this.getTabBar();if(tab)tab.setData({selected:3,signedIn:!!account})
 },
 async loadTeam(version=this.viewVersion) {
  this.setData({teamLoading:true,teamError:''})
  try {
   const bindings=await api.pendingBindings()
   if(version!==this.viewVersion||session.current()?.role!=='admin')return
   this.setData({teamLoading:false,bindings})
  }catch(error){if(version===this.viewVersion)this.setData({teamLoading:false,teamError:error.message})}
 },
 retryTeam(){this.loadTeam()},
 openSwitch(){wx.navigateTo({url:'/pages/identity-switch/index'})},
 openStat(e){this.openRecords({currentTarget:{dataset:{type:[1,0,2][Number(e.currentTarget.dataset.index)]}}})},
 openRecords(e){if(!this.data.account){this.login();return}if(this.data.account.bindingStatus!=='bound'){wx.showToast({title:this.data.account.bindingStatus==='rejected'?'会员确认未通过，请联系队务':'队务确认绑定后可查看记录',icon:'none'});return}wx.navigateTo({url:'/pages/records/index?type='+e.currentTarget.dataset.type})},
 openMembers(){wx.switchTab({url:'/pages/members/index'})},
 openCharges(){wx.navigateTo({url:'/pages/records/index?admin=charges'})},
 openConfirmation(){wx.navigateTo({url:'/pages/member-confirmation/index'})},
 openSettings(){wx.navigateTo({url:'/pages/settings/index'})},
 openMatch(e){wx.navigateTo({url:'/pages/match-detail/index?id='+encodeURIComponent(e.currentTarget.dataset.id)})},
 login(){if(!this.data.account)wx.navigateTo({url:'/pages/login/index'})}
})
