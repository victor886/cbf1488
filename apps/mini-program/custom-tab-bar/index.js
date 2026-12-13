const assets = require('../utils/design-assets')
const screens = ['183-671','7-102','8-28','103-738']
const names = ['Calendar','Medal','Persons','Person']
const labels = ['活动','出勤榜','队员','我的']
const paths = ['matches','leaderboard','members','profile']
Component({
 properties: { detail: Boolean, signedIn: Boolean, active: { type: Number, value: -1 } },
 data: { team: false, selected: 0, teamSet:names.map((name,j)=>({pagePath:"/pages/"+paths[j]+"/index",text:labels[j],icon:"/assets/figma/create-match/imgHeroUiIcon"+name+".svg"})), detailSet: names.map((name,j)=>({pagePath:'/pages/'+paths[j]+'/index',text:labels[j],icon:assets['8-88']['imgHeroUiIcon'+name]})), signedSet:names.map((name,j)=>({pagePath:'/pages/'+paths[j]+'/index',text:labels[j],icon:assets['8-138']['imgHeroUiIcon'+name+'KitVector']})), sets: screens.map((screen, i) => names.map((name, j) => ({
  pagePath: '/pages/' + paths[j] + '/index', text: labels[j],
  icon: assets[screen]['imgHeroUiIcon' + name + (i === 3 ? 'KitVector' : '')]
 }))) },
 observers: { active(value) { if (value >= 0) this.setData({selected:value}) } },
 lifetimes: { attached() { this.syncRole() } },
 pageLifetimes: { show() { this.syncRole() } },
 methods: {
  syncRole() { const session=require("../utils/session");this.setData({team:session.current()?.role==='admin'});session.restore().then(account=>this.setData({team:account?.role==='admin'})).catch(()=>this.setData({team:false})) },
  createMatch() { if(require("../utils/session").current()?.role!=='admin')return;wx.navigateTo({url:"/pages/create-match/index"}) },
  switchTab(event) {
   const { path, index } = event.currentTarget.dataset
   if (Number(index) === this.data.selected && getCurrentPages().length === 1) return
   wx.switchTab({url:path,success:()=>this.setData({selected:Number(index)})})
  }
 }
})
