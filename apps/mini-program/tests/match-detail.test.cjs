const {test}=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm')
const fs=require('node:fs')
function setup(api){
 let page;const notices=[]
 const mocks={'../../utils/cloud-api':api,'../../utils/presentation':{match:v=>v,media:v=>v},'../../utils/design-assets':{'183-976':{}},'../../utils/session':{current:()=>null,restore:async()=>{throw new Error('must not request auth for closed match')}},'../../utils/layout':{layout:()=>'',back:()=>{}}}
 vm.runInNewContext(fs.readFileSync(__dirname+'/../pages/match-detail/index.js','utf8'),{Page:p=>page=p,require:k=>mocks[k],getApp:()=>({globalData:{designPreview:false}}),wx:{showToast:v=>notices.push(v.title)},setTimeout,clearTimeout})
 page.setData=v=>Object.assign(page.data,v)
 return {page,notices}
}
test('first load and first onShow issue only one pair of reads',async()=>{let calls=0;const {page}=setup({match:async()=>{calls++;return {}},matchResults:async()=>({})});page.onLoad({id:'match'});page.onShow();await new Promise(resolve=>setImmediate(resolve));assert.equal(calls,1);assert.equal(page.data.loading,false)})
test('earlier response cannot overwrite newer detail',async()=>{let resolveFirst;let calls=0;const {page}=setup({match:()=>++calls===1?new Promise(r=>resolveFirst=r):Promise.resolve({title:'new'}),matchResults:async()=>({})});page.id='match';const first=page.load();await page.load();resolveFirst({title:'old'});await first;assert.equal(page.data.match.title,'new')})
test('closed or full match does not prompt login or confirmation',async()=>{const {page,notices}=setup({});page.data.loading=false;page.data.match={status:'upcoming',signupDeadline:new Date(Date.now()-1000).toISOString()};await page.startSignup();assert.equal(notices[0],'报名已截止');assert.equal(page.data.confirmSignup,false);page.data.match={status:'upcoming',signupDeadline:new Date(Date.now()+60000).toISOString(),registeredCount:2,maxPlayers:2};await page.startSignup();assert.equal(notices[1],'名额已满')})
