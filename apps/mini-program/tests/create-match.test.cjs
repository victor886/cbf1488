const {test}=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm')
const fs=require('node:fs')
function setup(api={}){
 let page;let exited=0;const app={globalData:{}}
 vm.runInNewContext(fs.readFileSync(__dirname+'/../pages/create-match/index.js','utf8'),{Page:p=>page=p,require:k=>k.endsWith('cloud-api')?api:k.endsWith('session')?{restore:async()=>({role:'admin'})}:{layout:()=>'',back:()=>exited++},getApp:()=>app,wx:{switchTab:()=>exited++,showToast:()=>{}},Date,Set,Math})
 page.setData=value=>{for(const [k,v] of Object.entries(value)){const keys=k.split('.');let target=page.data;for(const key of keys.slice(0,-1))target=target[key];target[keys.at(-1)]=v}}
 const day='2099-01-01';Object.assign(page.data.form,{title:'测试比赛',location:'测试场地',maxPlayers:'20',startAt:day+'T19:30:00+08:00',endAt:day+'T21:30:00+08:00',signupDeadline:day+'T18:30:00+08:00'})
 return {page,app,exits:()=>exited}
}
test('required and chronological fields gate preview, going back preserves input',()=>{const {page}=setup();page.data.form.title='';page.next();assert.equal(page.data.step,'basic');assert(page.data.error);page.data.form.title='比赛';page.data.form.endAt=page.data.form.startAt;page.next();assert.match(page.data.error,/结束时间/);page.data.form.endAt='2099-01-01T21:30:00+08:00';page.next();assert.equal(page.data.step,'content');page.preview();page.goBack();assert.equal(page.data.step,'content');assert.equal(page.data.form.title,'比赛')})
test('publish serializes double taps and reuses request id after uncertain response',async()=>{let finish,calls=0;const requests=[];const {page,app}=setup({createMatch:body=>{calls++;requests.push(body.requestId);return new Promise(resolve=>finish=resolve)}});page.requestId='mini_1234567890';const first=page.publish();await page.publish();assert.equal(calls,1);finish({id:'match_test'});await first;assert.equal(app.globalData.createdMatchId,'match_test');await page.publish();assert.equal(calls,1)})
test('failed publish keeps form and media for retry without reuploading',async()=>{let calls=0;const {page}=setup({createMatch:async()=>{if(++calls===1)throw new Error('网络暂不可用');return{id:'ok'}},discardMedia:async()=>{}});page.requestId='mini_1234567890';page.data.images=[{path:'tmp',url:'https://example.test/upload.jpg'}];await page.publish();assert.equal(page.data.busy,false);assert.match(page.data.error,/网络/);assert.equal(page.data.images.length,1);await page.publish();assert.equal(calls,2)})
