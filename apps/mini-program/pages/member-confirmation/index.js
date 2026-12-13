const api = require('../../utils/cloud-api')
const session = require('../../utils/session')
const { layout, back } = require('../../utils/layout')
Page({
 data: { layout:'', loading:true, error:'', rows:[], busyId:'', busyAction:'' },
 onLoad(){this.setData({layout:layout()})},
 onShow(){this.active=true;this.load()},
 onHide(){this.active=false;this.version=(this.version||0)+1},
 onUnload(){this.destroyed=true;this.active=false;this.version=(this.version||0)+1},
 onPullDownRefresh(){this.load().finally(()=>wx.stopPullDownRefresh())},
 async load(){
  if(this.data.busyId)return
  const version=this.version=(this.version||0)+1
  this.setData({loading:true,error:''})
  try{
   const account=await session.restore()
   if(version!==this.version)return
   if(account?.role!=='admin'){wx.showToast({title:'请先切换为队务身份',icon:'none'});back();return}
   const rows=await api.pendingBindings()
   if(version!==this.version)return
   this.setData({rows,loading:false})
  }catch(error){if(version===this.version)this.setData({loading:false,error:error.message})}
 },
 async decide(event){
  if(this.data.busyId)return
  const {id,action}=event.currentTarget.dataset
  const row=this.data.rows.find(item=>item.accountId===id)
  if(!row||!['confirm','reject'].includes(action))return
  if(action==='confirm'&&!row.memberId){wx.showToast({title:'手机号未匹配，无法确认',icon:'none'});return}
  const version=this.version
  this.setData({busyId:id,busyAction:action,error:''})
  try{
   if(action==='confirm')await api.confirmBinding(id,row.memberId)
   else await api.rejectBinding(id)
   if(version!==this.version)return
   this.setData({rows:this.data.rows.filter(item=>item.accountId!==id)})
   wx.showToast({title:action==='confirm'?'已确认':'已拒绝',icon:'none'})
  }catch(error){if(version===this.version){wx.showToast({title:error.message,icon:'none'});this.setData({error:error.message})}}
  finally{if(!this.destroyed){this.setData({busyId:'',busyAction:''});if(version!==this.version&&this.active)this.load()}}
 },
 goBack:back
})
