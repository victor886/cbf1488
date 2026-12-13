const api=require('../../utils/cloud-api')
const present=require('../../utils/presentation')
const {layout}=require('../../utils/layout')
const current=present.season()
Page({
 data:{layout:'',assets:require('../../utils/design-assets')['7-102'],period:'month',periods:[{key:'month',label:'本月'},{key:'season',label:'本赛季'},{key:'all',label:'累计'}],seasons:[current],seasonIndex:0,memberCount:0,rows:[],completedMatches:0,attendanceRate:'--',absence:'--',loading:true,error:''},
 onLoad(){this.setData({layout:layout()});this.load()},
 onShow(){const tab=this.getTabBar&&this.getTabBar();if(tab)tab.setData({selected:1})},
 async load(){const request=this.request=(this.request||0)+1;this.setData({loading:true,error:''});try{const result=await api.leaderboard(this.data.period,this.data.period==='all'?'all':this.data.seasons[this.data.seasonIndex].key);if(request!==this.request)return;this.setData({memberCount:result.memberCount??(result.members||[]).length,rows:(result.members||[]).map(present.member),completedMatches:result.completedMatches||0,attendanceRate:result.attendanceRate??'--',absence:result.absence??'--',loading:false})}catch(error){if(request===this.request)this.setData({loading:false,error:error.message})}},
 choosePeriod(e){this.setData({period:e.currentTarget.dataset.period});this.load()},
 chooseSeason(e){this.setData({seasonIndex:Number(e.detail.value)});this.load()},
 openMember(e){wx.navigateTo({url:'/pages/member-detail/index?id='+encodeURIComponent(e.currentTarget.dataset.id)})},retry(){this.load()}
})
