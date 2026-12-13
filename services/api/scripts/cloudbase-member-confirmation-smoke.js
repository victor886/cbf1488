// Native UI -> CloudBase event function -> API -> PG. Every write is a QA fixture.
import '../src/load-env.js'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import {createRequire} from 'node:module'
import {config} from '../src/config.js'
import {createToken} from '../src/auth/token.js'
import {CloudBaseRepository} from '../src/storage/cloudbase-repository.js'
const require=createRequire(import.meta.url)
const repo=new CloudBaseRepository(config.cloudbaseEnvId,config.cloudbaseApiKey)
assert.equal(config.cloudbaseEnvId,'huge-ocelot-d9gufllb9595dcbcc')
const run='qa_ui_'+crypto.randomBytes(6).toString('hex'),created=[]
const journal=new URL('../../../.local/member-ui-state.json',import.meta.url),backup=new URL('../../../.local/member-ui-session.json',import.meta.url)
const ids={admin:run+'_admin',owner:run+'_owner',matched:run+'_matched',member:run+'_member',unmatched:run+'_unmatched'}
let mini,saved,sessionRead=false
function persist(){fs.writeFileSync(journal,JSON.stringify({run,created}),{mode:0o600})}
async function insert(c,data){created.push([c,data.id]);persist();await repo.insert(c,data)}
const delay=ms=>new Promise(r=>setTimeout(r,ms))
async function settled(page,fn){for(let n=0;n<150;n++){const d=await page.data();if(fn(d))return d;await delay(100)}throw new Error('原生页面加载超时：'+page.path)}
const event=(id,action)=>({currentTarget:{dataset:{id,action}}})
try{
 await insert('members',{id:ids.owner,name:'陈宇',phone:'19900000990',number:'07',position:'后卫',avatar:'',balance:0,spentAmount:0,honors:0,testRunId:run})
 await insert('members',{id:ids.member,name:'王同学',phone:'19900000991',number:'12',position:'',avatar:'',balance:0,spentAmount:0,honors:0,testRunId:run})
 await insert('authUsers',{id:ids.admin,name:'陈宇',role:'admin',currentRole:'admin',memberId:ids.owner,testRunId:run})
 await insert('authUsers',{id:ids.matched,name:'王同学',role:'visitor',memberId:null,phone:'19900000991',countryCode:'86',wechatOpenId:run+'_matched_openid',testRunId:run})
 await insert('authUsers',{id:ids.unmatched,name:'张同学',role:'visitor',memberId:null,phone:'19900000992',countryCode:'86',wechatOpenId:run+'_unmatched_openid',testRunId:run})
 mini=await require('miniprogram-automator').connect({wsEndpoint:process.env.MINI_AUTOMATION_URL||'ws://127.0.0.1:9435'})
 saved=await mini.evaluate(function(){return wx.getStorageSync('cbf1488.business-session')||null});sessionRead=true
 fs.writeFileSync(backup,JSON.stringify(saved),{mode:0o600})
 const token=createToken({id:ids.admin,role:'admin',memberId:ids.owner},config.tokenSecret,600)
 await mini.evaluate(async function(token){getApp().globalData.designPreview=false;require('utils/session.js').clear();wx.setStorageSync('cbf1488.business-session',{token});await require('utils/session.js').restore()},token)
 let page=await mini.reLaunch('/pages/profile/index')
 await settled(page,d=>d.isTeam&&!d.teamLoading&&d.bindings.some(x=>x.accountId===ids.matched))
 await delay(700);await mini.screenshot({path:'/tmp/cbf-members-profile.png'})
 assert(await page.$('.common-entries'))
 await page.callMethod('openConfirmation');await delay(700);page=await mini.currentPage()
 let state=await settled(page,d=>!d.loading&&d.rows.some(x=>x.accountId===ids.unmatched));assert.equal(state.error,'')
 assert(state.rows.some(x=>x.accountId===ids.matched&&x.memberId===ids.member));assert(state.rows.some(x=>x.accountId===ids.unmatched&&!x.memberId))
 const buttons=await page.$$('.decision-actions button');assert.equal(buttons.length,state.rows.length*2)
 await delay(700);await mini.screenshot({path:'/tmp/cbf-members-list.png'})
 await page.callMethod('decide',event(ids.unmatched,'confirm'));assert.equal((await repo.get('authUsers',ids.unmatched)).memberId,null)
 await page.callMethod('decide',event(ids.unmatched,'reject'));assert((await repo.get('authUsers',ids.unmatched)).bindingRejectedAt)
 await page.callMethod('decide',event(ids.matched,'confirm'));assert.equal((await repo.get('authUsers',ids.matched)).memberId,ids.member)
 await page.callMethod('load');state=await settled(page,d=>!d.loading)
 assert(!state.rows.some(x=>[ids.matched,ids.unmatched].includes(x.accountId)))
 // If real pending applications exist, leave them untouched. Render the empty
 // view only in this in-memory page state; no real decisions or local DB.
 await page.setData({rows:[],error:'',loading:false});await delay(700);await mini.screenshot({path:'/tmp/cbf-members-empty.png'})
 const logo=await page.$('brand-empty');assert(logo)
 console.log('PASS native profile entry, two actions per row, mismatch no-write, reject/confirm PG persistence, reload removal and brand empty')
 for(const path of ['/pages/matches/index','/pages/members/index','/pages/leaderboard/index','/pages/records/index?type=0','/pages/records/index?type=3','/pages/records/index?admin=charges']){page=await mini.reLaunch(path);const d=await settled(page,d=>d.loading!==true);assert.equal(d.error||'','',path)}
 console.log('PASS empty-state pages and team charge history use real CloudBase APIs')
}finally{
 let failures=0
 if(mini){try{if(sessionRead){await mini.evaluate(async function(saved){require('utils/session.js').clear();if(saved?.token){wx.setStorageSync('cbf1488.business-session',saved);await require('utils/session.js').restore()}},saved);await mini.reLaunch('/pages/profile/index');fs.unlinkSync(backup)}}catch{failures++;console.log('Session restore requires private backup')}finally{try{await mini.disconnect()}catch{}}}
 for(const[c,id]of created.reverse()){const url=new URL(repo.baseUrl);url.searchParams.set('collection','eq.'+c);url.searchParams.set('id','eq.'+id);const response=await fetch(url,{method:'DELETE',headers:{authorization:'Bearer '+config.cloudbaseApiKey}});if(!response.ok)failures++}
 if(!failures){fs.unlinkSync(journal);console.log('CLEANUP PASS: QA records removed, original session restored; real pending applications untouched')}else {process.exitCode=1;console.log('CLEANUP FAILED: inspect private journal')}
}
