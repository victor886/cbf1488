const api=require('../../utils/cloud-api')
const {member}=require('../../utils/presentation')
const {layout}=require('../../utils/layout')
Page({
 data:{layout:'',assets:require('../../utils/design-assets')['8-28'],keyword:'',members:[],visibleMembers:[],featured:[],memberCount:0,newCount:0,newOnly:false,loading:true,error:''},
 onLoad(){this.setData({layout:layout()});this.load()},
 onShow(){const tab=this.getTabBar&&this.getTabBar();if(tab)tab.setData({selected:2})},
 async load(){this.setData({loading:true,error:''});try{const members=(await api.members('')).map(member);this.setData({members,featured:members.slice(0,3),memberCount:getApp().globalData.designPreview?24:members.length,newCount:getApp().globalData.designPreview?3:members.filter(m=>m.isNew).length,loading:false});this.filter()}catch(error){this.setData({loading:false,error:error.message})}},
 filter(){const q=this.data.keyword.trim().toLowerCase();this.setData({visibleMembers:this.data.members.filter(m=>(!this.data.newOnly||m.isNew)&&(!q||`${m.name} ${m.number}`.toLowerCase().includes(q)))})},
 search(e){this.setData({keyword:e.detail.value});this.filter()},
 chooseGroup(e){this.setData({newOnly:e.currentTarget.dataset.new===true||e.currentTarget.dataset.new==='true'});this.filter()},
 openMember(e){wx.navigateTo({url:'/pages/member-detail/index?id='+encodeURIComponent(e.currentTarget.dataset.id)})},retry(){this.load()}
})
