const api=require('../../utils/cloud-api')
const present=require('../../utils/presentation')
const {layout,back}=require('../../utils/layout')
Page({data:{layout:'',assets:require('../../utils/design-assets')['183-976'],match:null,loading:true,error:''},onLoad(options){this.id=options.id;this.setData({layout:layout()});this.load()},async load(){this.setData({loading:true,error:''});try{const match=present.match(await api.match(this.id));match.signups.sort((a,b)=>(a.signedAt||'').localeCompare(b.signedAt||''));match.signups=match.signups.map(p=>({...p,dateLabel:present.date(p.signedAt,true)}));this.setData({match,loading:false})}catch(error){this.setData({loading:false,error:error.message})}},goBack:back})
