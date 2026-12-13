const api=require('../../utils/cloud-api')
const present=require('../../utils/presentation')
const {layout,back}=require('../../utils/layout')
const titles=['缴费记录','出勤记录','我的荣誉','我的相册']
Page({
 data:{layout:'',title:'我的记录',emptyMessage:'暂无记录',rows:[],photos:[],loading:true,error:'',assets:require('../../utils/design-assets')['103-762']},
 onLoad(options){this.adminCharges=options.admin==='charges';this.type=Math.max(0,Math.min(3,Number(options.type)||0));this.setData({layout:layout(),title:this.adminCharges?'充值记录':titles[this.type],emptyMessage:this.adminCharges?'暂无充值记录':['暂无缴费记录','暂无出勤记录','暂无荣誉记录','暂无照片'][this.type]});this.load()},
 async load(){this.setData({loading:true,error:''});try{const r=this.adminCharges?{charges:await api.teamCharges()}:await api.records();const key=['charges','attendance','honors','photos'][this.type];const rows=(r[key]||[]).map(x=>({...x,title:x.title||(this.adminCharges?x.memberName:'')||x.note||'充值登记',dateLabel:this.type===3&&!x.date?'':this.type===0?String(x.date).slice(0,10).replace(/-/g,'/'):present.date(x.date),label:this.type===0?'¥'+Number(x.amount).toFixed(2):x.label||'',url:x.url?present.media(x.url):'',thumbUrl:x.thumbUrl?present.media(x.thumbUrl):present.media(x.url)}));this.setData({rows,photos:rows.filter(x=>x.url).map(x=>x.url),loading:false})}catch(e){this.setData({error:e.message,loading:false})}},
 open(e){const row=this.data.rows[e.currentTarget.dataset.index];if(row.url){wx.previewImage({current:row.url,urls:this.data.photos});return}if(row.matchId)wx.navigateTo({url:'/pages/match-detail/index?id='+encodeURIComponent(row.matchId)})},goBack:back
})
