// Read-only Figma fixtures. Enabled only by an explicit develop-build launch query.
const assets = require('./design-assets')
const people = [
 ['m_chen','陈宇','07','后卫',15],['m_lin','林楠','11','前锋',14],['m_zhou','周启','23','中锋',13],
 ['m_xu','徐鸣','09','后卫',12],['m_zhao','赵凡','18','新队员',0],['m_li','李川','06','新队员',0]
].map(([id,name,number,position,attendance],index)=>({id,name,number,position,attendance,avatar:'',rank:index+1}))
const roster = ['林楠','周启','徐鸣','王凯'].map((name,i)=>({memberId:people[i+1]?.id||'m_wang',name,initial:name.slice(0,1),number:people[i+1]?.number||'16',signedAt:`2026-10-14T${10+i}:30:00+08:00`,avatar:''}))
const matches = [
 {id:'design-upcoming',title:'社区六之家篮球友谊赛',status:'upcoming',startAt:'2026-10-15T19:30:00+08:00',endAt:'2026-10-15T21:30:00+08:00',signupDeadline:'2026-10-15T18:30:00+08:00',maxPlayers:20,registeredCount:4},
 {id:'design-live',title:'社区六之家三人赛',status:'live',startAt:'2026-10-15T15:00:00+08:00',endAt:'2026-10-15T17:00:00+08:00',signupDeadline:'2026-10-15T14:00:00+08:00',maxPlayers:12,registeredCount:12},
 {id:'design-completed',title:'社区六之家篮球交流赛',status:'completed',startAt:'2026-10-12T20:00:00+08:00',endAt:'2026-10-12T22:00:00+08:00',signupDeadline:'2026-10-12T19:00:00+08:00',maxPlayers:20,registeredCount:20}
].map(m=>({...m,location:'社区六之家篮球场',tags:[m.status==='live'?'3人制':'5人制','均衡分组','新人友好'],format:m.status==='live'?'3人制 友谊赛 · 4队循环赛':'5人制 友谊赛 · 4队均衡分组',coverUrl:'',images:[assets['183-976'].img,assets['183-976'].img],description:'按现场水平均衡分队，四节比赛，每节 10 分钟。请提前 15 分钟到场，带好球鞋与饮用水。',descriptionTitle:'以球会友，尽兴就好',venueTags:['室内场馆','中等强度','新人友好'],organizer:'陈宇 · 社区六之家',feeDescription:'已预付，本次无需支付',paymentNote:'免费报名 · 已预付，无需再次支付',signups:roster}))
const result={published:true,champion:'蓝队',updatedAt:'2026-10-12T22:15:00+08:00',scoreNote:'全场比分为四节得分之和。本场无加时。',teams:[{name:'蓝队'},{name:'白队'},{name:'红队'},{name:'黑队'}],games:[{round:'半决赛',teamA:'蓝队',scoreA:58,teamB:'白队',scoreB:52},{round:'半决赛',teamA:'红队',scoreA:46,teamB:'黑队',scoreB:61},{round:'决赛',teamA:'蓝队',scoreA:68,teamB:'黑队',scoreB:62}],periodScores:[{label:'蓝队',quarters:[18,16,20,14],total:68},{label:'黑队',quarters:[15,17,16,14],total:62}]}
function enabled(){return getApp().globalData.designPreview===true}
function read(action,params={}){
 if(!enabled())throw new Error('设计预览未启用')
 let data
 if(action==='matches')data=matches.filter(m=>!params.status||params.status==='all'||m.status===params.status).map((m,i)=>({...m,signups:m.signups.slice(0,3).map((p,j)=>({...p,avatar:assets['183-671'][['imgAvatar','imgAvatar1','imgAvatar2','imgAvatar3','imgAvatar4'][(i+j)%5]]}))}))
 else if(action==='match'){const record=matches.find(m=>m.id===params.id);data=record?{...record,isSignedUp:record.status==='upcoming'&&getApp().globalData.previewSignedUp===true,wasCancelled:record.status==='upcoming'&&getApp().globalData.previewCancelled===true,registeredCount:record.registeredCount+(record.status==='upcoming'&&getApp().globalData.previewSignedUp?1:0)}:null}
 else if(action==='matchResults')data=params.id==='design-completed'?result:{published:false,teams:[],games:[]}
 else if(action==='members')data=people
 else if(action==='leaderboard')data={period:params.period,memberCount:24,completedMatches:18,attendanceRate:'92%',absence:2,members:people.slice(0,5)}
 else if(action==='member'){const m=people.find(p=>p.id===params.id);data=m?{...m,attendanceLabel:'稳定出勤',attendanceStats:{month:4,season:15,total:42},completedMatches:[{id:'design-upcoming',title:'周四开放局 · 星河球馆',startAt:'2026-10-01T19:30:00+08:00'},{id:'design-completed',title:'周四开放局 · 星河球馆',startAt:'2026-09-24T19:30:00+08:00'}],videoTitle:'陈宇 · 本周精彩片段',videoUrl:''}:null}
 else if(action==='health')data={name:'design-preview'}
 if(data==null)throw new Error('此设计预览数据不存在')
 return JSON.parse(JSON.stringify(data))
}
module.exports={enabled,read}
