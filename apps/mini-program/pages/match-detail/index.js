const api=require('../../utils/cloud-api')
const present=require('../../utils/presentation')
const allAssets=require('../../utils/design-assets')
const session=require('../../utils/session')
const {layout,back}=require('../../utils/layout')
Page({
 data:{layout:'',assets:allAssets['183-976'],signedAssets:allAssets['187-1447'],toast:'',pendingAssets:allAssets['183-1475'],liveAssets:allAssets['206-1992'],resultAssets:allAssets['183-1582'],tab:'details',match:null,result:{published:false,teams:[],games:[]},semis:[],final:null,showRoster:false,confirmSignup:false,submitting:false,loading:true,error:''},
 onUnload(){this.disposed=true;this.loadVersion=(this.loadVersion||0)+1;clearTimeout(this.toastTimer)},onLoad(options){this.id=options.id||'';this.setData({layout:layout(),tab:options.tab==='results'?'results':'details'});this.load()},
 onShow(){if(!this.shown){this.shown=true;return}if(this.id)this.load()},
 async load(){const version=this.loadVersion=(this.loadVersion||0)+1;if(!this.id){this.setData({loading:false,error:'比赛编号无效'});return}this.setData({loading:true,error:''});try{const [record,result]=await Promise.all([api.match(this.id),api.matchResults(this.id)]);if(this.disposed||version!==this.loadVersion)return;const match=present.match(record);match.detailCover=present.media(record.coverUrl,allAssets['183-976'].img);match.accountName=(getApp().globalData.designPreview?getApp().globalData.previewAccount:session.current())?.name||'';match.accountInitial=match.accountName.slice(0,1);const games=(result.games||[]).map((g,i)=>({...g,key:String(i)}));this.setData({match,result:{...result,games,teams:result.teams||[]},semis:games.filter(g=>g.round==='半决赛'),final:games.find(g=>g.round==='决赛')||games[games.length-1]||null,loading:false})}catch(error){if(!this.disposed&&version===this.loadVersion)this.setData({loading:false,error:error.message})}},
 chooseTab(e){this.setData({tab:e.currentTarget.dataset.tab})},toggleRoster(){wx.navigateTo({url:'/pages/roster/index?id='+encodeURIComponent(this.id)})},
 openMember(e){wx.navigateTo({url:'/pages/member-detail/index?id='+encodeURIComponent(e.currentTarget.dataset.id)})},
 previewImage(e){wx.previewImage({current:e.currentTarget.dataset.url,urls:this.data.match.images})},
 async startSignup(){
  if(this.data.submitting||this.data.loading||!this.data.match)return
  const match=this.data.match
  if(match.readOnlyApi){wx.showToast({title:'当前是 API 只读预览，暂不支持报名',icon:'none'});return}
  if(!getApp().globalData.designPreview){const deadline=Date.parse(match.signupDeadline);if(match.status!=='upcoming'||!Number.isFinite(deadline)||deadline<=Date.now()||Date.parse(match.startAt)<=Date.now()){wx.showToast({title:'报名已截止',icon:'none'});return}if(!match.isSignedUp&&match.registeredCount>=match.maxPlayers){wx.showToast({title:'名额已满',icon:'none'});return}}
  if(getApp().globalData.designPreview){if(getApp().globalData.previewAccount)this.setData({confirmSignup:true});else wx.navigateTo({url:'/pages/login/index'});return}
  try{const account=await session.restore();if(!account){wx.navigateTo({url:'/pages/login/index'});return}if(account.currentRole==='admin'){wx.showToast({title:'请先切换为队员身份',icon:'none'});wx.navigateTo({url:'/pages/identity-switch/index'});return}if(account.bindingStatus!=='bound'){wx.showToast({title:'队务确认绑定后才能报名',icon:'none'});return}if(!this.disposed)this.setData({confirmSignup:true})}catch(e){wx.showToast({title:e.message,icon:'none'})}
 },
 cancelSignupDialog(){if(!this.data.submitting)this.setData({confirmSignup:false})},
 async confirmSignupAction(){
  if(this.data.submitting)return
  const signed=!this.data.match.isSignedUp
  if(getApp().globalData.designPreview){getApp().globalData.previewSignedUp=signed;getApp().globalData.previewCancelled=!signed}
  this.setData({submitting:true})
  try{
   if(!getApp().globalData.designPreview)await (signed?api.signup(this.id):api.cancelSignup(this.id))
   if(this.disposed)return
   this.setData({confirmSignup:false,toast:signed?'success':'cancelled'})
   await this.load()
   clearTimeout(this.toastTimer);this.toastTimer=setTimeout(()=>this.dismissToast(),2500)
  }catch(e){if(this.disposed)return;this.setData({confirmSignup:false});wx.showToast({title:e.message||'操作失败，请重试',icon:'none'});await this.load()}
  finally{if(!this.disposed)this.setData({submitting:false})}
 },
 dismissToast(){this.setData({toast:''})},openScore(){wx.navigateTo({url:'/pages/score-detail/index?id='+encodeURIComponent(this.id)})},
 returnToList(){wx.switchTab({url:'/pages/matches/index'})},retry(){this.load()},goBack:back
})
