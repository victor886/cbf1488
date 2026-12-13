const api=require('../../utils/cloud-api')
const present=require('../../utils/presentation')
const {layout,back}=require('../../utils/layout')
Page({
 data:{layout:'',preview:false,assets:require('../../utils/design-assets')['8-88'],member:null,photos:[],history:[],showAll:false,loading:true,error:''},
 onLoad(options){this.id=options.id||'';this.setData({layout:layout(),preview:getApp().globalData.designPreview===true});this.load()},
 async load(){if(!this.id){this.setData({loading:false,error:'队员编号无效'});return}this.setData({loading:true,error:''});try{const record=await api.member(this.id);const member=present.member(record);member.attendanceStats=member.attendanceStats||{month:0,season:0,total:member.attendance||0};member.completedMatches=(member.completedMatches||[]).map(m=>{const p=present.parts(m.startAt);return {...m,dateLabel:p?String(p.month).padStart(2,'0')+'.'+String(p.day).padStart(2,'0'):''}});const photos=(record.photos||[]).map(p=>({...p,url:present.media(p.url),thumbUrl:present.media(p.thumbUrl||p.url)})).filter(p=>p.url&&p.thumbUrl);this.setData({member,photos,loading:false});this.updateHistory()}catch(error){this.setData({loading:false,error:error.message})}},
 updateHistory(){const all=this.data.member.completedMatches;this.setData({history:this.data.showAll?all:all.slice(0,2)})},toggleHistory(){this.setData({showAll:!this.data.showAll});this.updateHistory()},
 previewPhoto(e){const current=this.data.photos[Number(e.currentTarget.dataset.index)];if(current)wx.previewImage({current:current.url,urls:this.data.photos.map(p=>p.url)})},
 openMatch(e){wx.navigateTo({url:'/pages/match-detail/index?id='+encodeURIComponent(e.currentTarget.dataset.id)})},previewVideo(){wx.showToast({title:'设计稿未提供视频文件',icon:'none'})},retry(){this.load()},goBack:back
})
