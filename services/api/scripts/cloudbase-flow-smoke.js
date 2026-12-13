// Explicit cloud-only integration test. Creates isolated fixtures, always cleans them.
import '../src/load-env.js'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import { config } from '../src/config.js'
import { createToken } from '../src/auth/token.js'
import { CloudBaseRepository } from '../src/storage/cloudbase-repository.js'

const base = 'https://huge-ocelot-d9gufllb9595dcbcc-1527687074.ap-shanghai.app.tcloudbase.com/api'
assert.equal(config.cloudbaseEnvId,'huge-ocelot-d9gufllb9595dcbcc')
assert(config.cloudbaseApiKey && config.tokenSecret.length>=32,'缺少云端测试凭据')
const run='qa_'+crypto.randomBytes(7).toString('hex')
const repo=new CloudBaseRepository(config.cloudbaseEnvId,config.cloudbaseApiKey)
const created=[]
const journal=new URL('../../../.local/flow-test-state.json',import.meta.url)
function persist(){fs.writeFileSync(journal,JSON.stringify({run,created,media}),{mode:0o600})}
let media
let mini
const sessionBackup=new URL('../../../.local/flow-test-session.json',import.meta.url)
let originalSession
const passed=[]
const auths=[0,1,2].map(i=>({id:`${run}_a${i}`,memberId:`${run}_m${i}`,role:'member'}))
const tokens=auths.map((a,i)=>createToken(i===0?{id:a.id,role:'visitor'}:a,config.tokenSecret,600))
const adminToken=createToken({id:run+'_admin',role:'admin'},config.tokenSecret,600)
async function request(path,token,method='GET',body,expected=200){
 const response=await fetch(base+path,{method,headers:{...(token?{authorization:'Bearer '+token}:{}),...(body instanceof FormData?{}:{'content-type':'application/json'})},...(body===undefined?{}:{body:body instanceof FormData?body:JSON.stringify(body)}),signal:AbortSignal.timeout(30000)})
 const payload=await response.json();assert.equal(response.status,expected,`${method} ${path}: ${payload.error?.code||response.status}`);return payload
}
async function insert(collection,record){created.push([collection,record.id]);persist();await repo.insert(collection,record)}
function check(name){passed.push(name);console.log('PASS',name)}
async function createMatch(suffix,overrides={}){
 const now=Date.now();const record={title:run+'_'+suffix,location:'自动化测试场地',maxPlayers:2,startAt:new Date(now+86400000).toISOString(),endAt:new Date(now+90000000).toISOString(),signupDeadline:new Date(now+3600000).toISOString(),coverUrl:media?.url||'',images:media?[media.url]:[],description:'自动测试，结束后删除',...overrides}
 const response=await request('/admin/matches',adminToken,'POST',record,201);created.push(['matches',response.data.id]);persist();return response.data
}
try{
 await repo.healthCheck()
 const rosterPhoto=(await repo.list('members')).find(m=>m.rosterSource==='players_info_v1')?.photos?.[0]
 for(let i=0;i<3;i++){await insert('members',{id:auths[i].memberId,name:'测试队员'+i,number:String(i+1),position:'后卫',phone:'1990000000'+i,avatar:'',...(i===0&&rosterPhoto?{photos:[rosterPhoto]}:{}),joinedAt:'2026-11-18',spentAmount:0,balance:0,honors:0,testRunId:run});await insert('authUsers',{...auths[i],...(i===0?{memberId:null,role:'visitor',countryCode:'86',phone:'19900000000',wechatOpenId:run+'_openid'}:{}),testRunId:run})}
 await insert('charges',{id:run+'_charge',memberId:auths[0].memberId,amount:100,date:'2026-11-18',note:'测试登记',testRunId:run})
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jB2kAAAAASUVORK5CYII=','base64')
 const form=new FormData();form.append('file',new Blob([png],{type:'image/png'}),'qa.png')
 media=(await request('/admin/uploads',adminToken,'POST',form,201)).data
 persist();assert.equal(media.bucket,'cbf1488-media')
 const downloaded=await fetch(media.url);assert.equal(downloaded.status,200);assert(Buffer.from(await downloaded.arrayBuffer()).equals(png));check('CloudBase 上传及公开下载字节一致')
 const match=await createMatch('main')
 const id=match.id
 await request(`/matches/${id}/signups`,null,'POST',{},401)
 await request(`/admin/matches`,tokens[0],'POST',{},403);check('游客不能报名，队员不能创建比赛')
 await request(`/matches/${id}/signups`,tokens[0],'POST',{},403)
 await request(`/admin/bindings/${auths[0].id}`,tokens[1],'POST',{memberId:auths[0].memberId},403)
 const pendingBindings=(await request('/admin/bindings',adminToken)).data
 assert(pendingBindings.some(b=>b.accountId===auths[0].id&&b.memberId===auths[0].memberId))
 await request(`/admin/bindings/${auths[0].id}`,adminToken,'POST',{memberId:auths[0].memberId})
 const approved=(await request('/auth/me',tokens[0])).data
 assert.equal(approved.bindingStatus,'bound');assert(approved.refreshedToken)
 tokens[0]=approved.refreshedToken
 check('未绑定禁止报名、队员禁止审批、队务确认后刷新权限')
 await request('/auth/switch-role',tokens[1],'POST',{role:'admin'},403)
 await repo.mutate('authUsers',auths[0].id,current=>({...current,role:'admin',currentRole:'member'}))
 const teamSession=(await request('/auth/switch-role',tokens[0],'POST',{role:'admin'})).data
 assert.equal(teamSession.user.currentRole,'admin');assert.deepEqual(teamSession.user.availableRoles,['member','admin'])
 await request('/admin/dashboard',teamSession.token)
 assert.equal((await request('/me/records',teamSession.token)).data.charges.length,1)
 await request('/me/records',adminToken,'GET',undefined,403)
 const memberSession=(await request('/auth/switch-role',teamSession.token,'POST',{role:'member'})).data
 tokens[0]=memberSession.token
 assert.equal(memberSession.user.currentRole,'member')
 await request('/admin/dashboard',tokens[0],'GET',undefined,403)
 check('双身份服务端切换、队务工作台权限及普通队员越权拦截')
 await request(`/matches/${id}/signups`,tokens[0],'POST',{},201)
 assert((await request(`/matches/${id}`,tokens[0])).data.isSignedUp)
 await request(`/matches/${id}/signups`,tokens[0],'POST',{},409)
 await request(`/matches/${id}/signups`,tokens[1],'POST',{},201)
 await request(`/matches/${id}/signups`,tokens[2],'POST',{},409);check('报名持久化、重复报名及满员拦截')
 await request(`/matches/${id}/signups/me`,tokens[1],'DELETE')
 const racing=await Promise.all(tokens.slice(1).map(async token=>{const r=await fetch(`${base}/matches/${id}/signups`,{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:'{}'});return r.status}))
 assert.deepEqual(racing.sort(),[201,409]);assert.equal((await request(`/matches/${id}`,tokens[0])).data.registeredCount,2);check('并发竞争最后名额不超卖')
 await request(`/matches/${id}/signups/me`,tokens[0],'DELETE')
 assert((await request(`/matches/${id}`,tokens[0])).data.wasCancelled)
 await request(`/matches/${id}/signups/me`,tokens[0],'DELETE',undefined,409)
 await request(`/matches/${id}/signups`,tokens[0],'POST',{},201);check('取消报名、重复取消及重新报名')
 const expired=await createMatch('expired')
 await repo.mutate('matches',expired.id,current=>({...current,signupDeadline:new Date(Date.now()-60000).toISOString()}))
 await request(`/matches/${expired.id}/signups`,tokens[0],'POST',{},409);check('截止时间拦截')
 if(process.env.MINI_AUTOMATION_URL){
  const require=createRequire(new URL('../../../apps/mini-program/package.json',import.meta.url));const automator=require('miniprogram-automator')
  mini=await automator.connect({wsEndpoint:process.env.MINI_AUTOMATION_URL})
  originalSession=await mini.evaluate(()=>wx.getStorageSync('cbf1488.business-session'))
  fs.writeFileSync(sessionBackup,JSON.stringify(originalSession||null),{mode:0o600})
  await mini.evaluate(async function(token){getApp().globalData.designPreview=false;require('utils/session.js').clear();wx.setStorageSync('cbf1488.business-session',{token});await require('utils/session.js').restore()},tokens[0])
  let page=await mini.reLaunch(`/pages/match-detail/index?id=${id}`)
  for(let n=0;n<100&&(await page.data()).loading;n++)await page.waitFor(100)
  assert((await page.data()).match.isSignedUp)
  await mini.evaluate(async()=>{const p=getCurrentPages().slice(-1)[0];await p.startSignup();if(!p.data.confirmSignup)throw new Error('没有取消确认层');await p.confirmSignupAction()})
  assert.equal((await page.data()).match.isSignedUp,false)
  await mini.evaluate(async()=>{const p=getCurrentPages().slice(-1)[0];await p.startSignup();await p.confirmSignupAction()})
  assert((await page.data()).match.isSignedUp)
  await page.waitFor(500);await mini.screenshot({path:'/tmp/cbf-flow-signed.png'})
  page=await mini.reLaunch('/pages/records/index?type=0');for(let n=0;n<100&&(await page.data()).loading;n++)await page.waitFor(100)
  assert.equal((await page.data()).rows.length,1);await page.waitFor(500);await mini.screenshot({path:'/tmp/cbf-flow-records.png'})
  check('原生小程序云函数链路：取消、重新报名、缴费记录')
 }
 const rejectAccount={id:run+'_reject',role:'visitor',memberId:null,wechatOpenId:run+'_reject_openid',countryCode:'86',phone:'19900000000',testRunId:run}
 await insert('authUsers',rejectAccount)
 const beforeReject=(await request('/admin/bindings',adminToken)).data
 assert(beforeReject.some(x=>x.accountId===rejectAccount.id))
 assert(!JSON.stringify(beforeReject).includes(rejectAccount.wechatOpenId))
 await request('/admin/bindings/'+rejectAccount.id+'/reject',tokens[1],'POST',{},403)
 await request('/admin/bindings/'+rejectAccount.id+'/reject',adminToken,'POST',{})
 await request('/admin/bindings/'+rejectAccount.id+'/reject',adminToken,'POST',{})
 assert(!(await request('/admin/bindings',adminToken)).data.some(x=>x.accountId===rejectAccount.id))
 const rejectedUser=await repo.get('authUsers',rejectAccount.id)
 assert.equal(rejectedUser.role,'visitor');assert.equal(rejectedUser.memberId,null);assert(rejectedUser.bindingRejectedAt)
 const rejectedToken=createToken({id:rejectAccount.id,role:'visitor'},config.tokenSecret,600)
 assert.equal((await request('/auth/me',rejectedToken)).data.bindingStatus,'rejected')
 await request('/admin/bindings/'+rejectAccount.id,adminToken,'POST',{memberId:auths[0].memberId},409)
 await request('/admin/bindings/'+auths[0].id+'/reject',adminToken,'POST',{},409)
 check('拒绝申请持久化、重复点击幂等、队员越权拦截及已绑定账号保护')
 await request(`/admin/matches/${id}`,adminToken,'PATCH',{status:'live'})
 await request(`/matches/${id}/signups/me`,tokens[0],'DELETE',undefined,409)
 await request(`/matches/${id}/signups`,tokens[0],'POST',{},409)
 assert.equal((await request(`/matches/${id}/results`)).data.published,false)
 const result={published:true,champion:'测试蓝队',games:[{round:'决赛',teamA:'测试蓝队',scoreA:10,teamB:'测试白队',scoreB:8}],teams:[{name:'测试蓝队',players:[{memberId:auths[0].memberId,points:10}]},{name:'测试白队',players:[]}],periodScores:[{label:'测试蓝队',quarters:[2,2,3,3],total:10},{label:'测试白队',quarters:[2,2,2,2],total:8}]}
 await request(`/admin/matches/${id}`,adminToken,'PATCH',{status:'completed',result})
 assert.equal((await request(`/matches/${id}/results`)).data.games[0].scoreA,10)
 await request(`/admin/matches/${id}`,adminToken,'PATCH',{status:'upcoming'},409);check('比赛中禁止写报名，赛果发布及状态回退拦截')
 assert.equal((await request('/auth/me',tokens[0])).data.honors,1)
 const records=(await request('/me/records',tokens[0])).data
 assert(records.attendance.some(x=>x.matchId===id));assert(records.honors.some(x=>x.matchId===id));assert.equal(records.charges.length,1);assert(records.photos.some(x=>x.url===media.url))
 const other=(await request('/me/records',tokens[1])).data;assert.equal(other.charges.length,0)
 if(rosterPhoto){assert(records.photos.some(p=>p.id===rosterPhoto.id&&p.thumbUrl&&p.thumbUrl!==p.url));assert(!other.photos.some(p=>p.id===rosterPhoto.id));check('本人定妆照缩略图/大图分离，相册不串人')}
 const leaderboard=(await request('/leaderboard?period=all')).data;assert(leaderboard.members.some(m=>m.id===auths[0].memberId&&m.attendance===1))
 const publicMember=(await request('/members/'+auths[0].memberId)).data;assert(!('phone' in publicMember));check('出勤榜、缴费/出勤/荣誉/相册记录及隐私隔离')
 if(mini){
  const targets=[['/pages/matches/index','visibleMatches'],['/pages/leaderboard/index',null],['/pages/members/index',null],['/pages/profile/index',null],['/pages/member-detail/index?id='+auths[0].memberId,null],['/pages/roster/index?id='+id,null],['/pages/score-detail/index?id='+id,null],['/pages/settings/index',null],['/pages/login/index',null]]
  for(const [path] of targets){const page=await mini.reLaunch(path);for(let n=0;n<150&&(await page.data()).loading;n++)await page.waitFor(100);const state=await page.data();assert.equal(state.loading===true,false,path);assert.equal(state.error||'','',path)}
  for(const type of [1,2,3]){const page=await mini.reLaunch('/pages/records/index?type='+type);for(let n=0;n<150&&(await page.data()).loading;n++)await page.waitFor(100);assert.equal((await page.data()).error||'','');assert((await page.data()).rows.length>0,'records '+type)}
  check('所有原生页面及四类个人记录均读取真实云端数据')
 }

 console.log(JSON.stringify({run,passed:passed.length,realPhoneAuthorizationTested:false}))
}finally{
 if(mini){try{await mini.evaluate(async function(saved){require('utils/session.js').clear();if(saved && saved.token){wx.setStorageSync('cbf1488.business-session',saved);await require('utils/session.js').restore()}},originalSession||null);await mini.reLaunch('/pages/profile/index');if(fs.existsSync(sessionBackup))fs.unlinkSync(sessionBackup)}catch(error){console.log('Simulator session restore unavailable; clearing test state on next launch')}finally{try{await mini.disconnect()}catch{}}}
 let cleanFailures=0
 for(const [collection,id] of created.reverse()){
  const url=new URL(repo.baseUrl);url.searchParams.set('collection','eq.'+collection);url.searchParams.set('id','eq.'+id)
  const response=await fetch(url,{method:'DELETE',headers:{authorization:'Bearer '+config.cloudbaseApiKey}});if(!response.ok)cleanFailures++
 }
 if(media){const response=await fetch(media.url,{method:'DELETE',headers:{authorization:'Bearer '+config.cloudbaseApiKey}});if(!response.ok&&response.status!==404)cleanFailures++}
 console.log('CLEANUP',cleanFailures===0?'PASS':'FAILED '+cleanFailures)
 if(cleanFailures)process.exitCode=1;else fs.unlinkSync(journal)
}
