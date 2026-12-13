import assert from 'node:assert/strict'
import {createWechatVerifier} from './wechat.js'
const calls=[]
const verifier=createWechatVerifier({appId:'wx_test',appSecret:'test-secret',request:async(url,opts)=>{calls.push({url:String(url),opts});return {ok:true,json:async()=>String(url).includes('jscode2session')?{openid:'openid-a',session_key:'hidden'}:String(url).includes('stable_token')?{access_token:'token',expires_in:7200}:{phone_info:{purePhoneNumber:'13800000000',countryCode:'86',watermark:{appid:'wx_test'}}}}}})
await assert.rejects(()=>verifier({loginCode:'bad space',phoneCode:'p'}),{code:'INVALID_CODE'})
assert.equal(calls.length,0)
assert.deepEqual(await verifier({loginCode:'code',phoneCode:'phone-code'}),{openId:'openid-a',phone:'13800000000',countryCode:'86'})
assert.equal(JSON.parse(calls[2].opts.body).openid,'openid-a')
await verifier({loginCode:'code2',phoneCode:'phone-code2'})
assert.equal(calls.filter(c=>c.url.includes('stable_token')).length,1)
const mismatch=createWechatVerifier({appId:'wx_test',appSecret:'secret',request:async(url)=>({ok:true,json:async()=>String(url).includes('jscode2session')?{openid:'id'}:String(url).includes('stable_token')?{access_token:'token',expires_in:7200}:{phone_info:{purePhoneNumber:'13800000000',countryCode:'86',watermark:{appid:'wrong'}}}})})
await assert.rejects(()=>mismatch({loginCode:'code',phoneCode:'code'}),{code:'INVALID_PHONE_IDENTITY'})
console.log('PASS: invalid code rejected; openid binding sent; token cache; appid watermark verified')
const {createAuthRouter}=await import('../routes/auth.js')
const {verifyToken}=await import('./token.js')
const {config}=await import('../config.js')
const data={members:[{id:'member-a',phone:'13800000000',name:'测试',spentAmount:0}],matches:[],authUsers:[]}
const repo={list:async c=>structuredClone(data[c]||[]),get:async(c,id)=>structuredClone((data[c]||[]).find(x=>x.id===id)||null),insert:async(c,v)=>(data[c]||=[]).push(v),mutate:async(c,id,fn)=>{let i=data[c].findIndex(x=>x.id===id);let next=await fn(structuredClone(data[c][i]));if(next!==undefined)data[c][i]=next;return data[c][i]}}
let currentOpenId='openid-a'
const router=createAuthRouter(repo,async()=>({openId:currentOpenId,phone:'13800000000',countryCode:'86'}))
const handler=router.stack.find(l=>l.route?.path==='/wechat').route.stack[0].handle
async function invoke(body){let result,err;await handler({body},{setHeader(){},json(v){result=v}},e=>{err=e});if(err)throw err;return result}
await assert.rejects(()=>invoke({}),{code:'CONSENT_REQUIRED'})
const pending=await invoke({consentVersion:'2026-11-18'})
assert.equal(pending.data.user.bindingStatus,'pending');assert.equal(pending.data.user.role,'visitor')
assert.equal(data.members[0].wechatOpenId,undefined)
const {confirmBinding}=await import('./binding.js')
await confirmBinding(repo,pending.data.user.id,'member-a','admin-test')
const bound=await invoke({consentVersion:'2026-11-18'})
assert.equal(bound.data.user.bindingStatus,'bound');assert.equal(bound.data.user.role,'member')
const claims=verifyToken(bound.data.token,config.tokenSecret);assert.equal(claims.memberId,'member-a')
currentOpenId='openid-b'
const other=await invoke({consentVersion:'2026-11-18'})
assert.equal(other.data.user.bindingStatus,'pending');assert.equal(other.data.user.role,'visitor')
await assert.rejects(()=>confirmBinding(repo,other.data.user.id,'member-a','admin-test'),{code:'BINDING_CONFLICT'})
assert.equal(data.members[0].wechatOpenId,'openid-a')
assert.equal(data.authUsers.find(x=>x.id===other.data.user.id).role,'visitor')
assert(!JSON.stringify(bound.data.user).includes('openid-a'))
console.log('PASS: phone match stays pending; explicit team confirmation; second account cannot claim; no admin escalation or OpenID leak')
const owner=data.authUsers.find(x=>x.id===bound.data.user.id)
owner.role='admin';owner.currentRole='member'
const switchHandler=router.stack.find(l=>l.route?.path==='/switch-role').route.stack.at(-1).handle
async function switchFor(accountId,role){let result,err;await switchHandler({auth:{accountId},body:{role}},{setHeader(){},json(v){result=v}},e=>{err=e});if(err)throw err;return result}
const asTeam=await switchFor(owner.id,'admin')
assert.deepEqual(asTeam.data.user.availableRoles,['member','admin'])
assert.equal(verifyToken(asTeam.data.token,config.tokenSecret).role,'admin')
const asMember=await switchFor(owner.id,'member')
assert.equal(asMember.data.user.currentRole,'member')
assert.equal(verifyToken(asMember.data.token,config.tokenSecret).role,'member')
assert.equal(owner.role,'admin')
await assert.rejects(()=>switchFor(other.data.user.id,'admin'),{code:'ROLE_NOT_AVAILABLE'})
await assert.rejects(()=>switchFor(other.data.user.id,'member'),{code:'ROLE_NOT_AVAILABLE'})
assert.equal(data.authUsers.find(x=>x.id===other.data.user.id).role,'visitor')
// Confirming a team account's member profile must retain its team entitlement.
data.members.push({id:'member-b',phone:'13900000000',name:'队务本人'})
const teamOnly=data.authUsers.find(x=>x.id===other.data.user.id)
teamOnly.role='admin';teamOnly.phone='13900000000';delete teamOnly.bindingMemberId
await confirmBinding(repo,teamOnly.id,'member-b',owner.id)
assert.equal(data.authUsers.find(x=>x.id===teamOnly.id).role,'admin')
console.log('PASS: team/member switch preserves entitlement; unauthorized role rejected; team account can bind member profile')
