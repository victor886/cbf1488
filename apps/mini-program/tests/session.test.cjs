const {test}=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm')
const fs=require('node:fs')
function setup(extra={}){
 let saved={token:'old'};let resolve,reject
 const request=new Promise((a,b)=>{resolve=a;reject=b})
 const context={module:{exports:{}},wx:{getStorageSync:()=>saved,setStorageSync:(_k,v)=>saved=v,removeStorageSync:()=>saved=null},require:()=>({account:()=>request,...extra})}
 vm.runInNewContext(fs.readFileSync(__dirname+'/../utils/session.js','utf8'),context)
 return {session:context.module.exports,resolve,reject,saved:()=>saved,setSaved:v=>saved=v}
}
test('logout while profile request is pending cannot restore account',async()=>{const s=setup();const p=s.session.restore();s.session.clear();s.resolve({name:'old user'});await p;assert.equal(s.session.current(),null);assert.equal(s.saved(),null)})
test('obsolete unauthorized request cannot clear replacement session',async()=>{const s=setup();const p=s.session.restore();s.session.clear();s.setSaved({token:'new'});s.session.invalidate('old');s.reject(Object.assign(new Error('expired'),{code:'INVALID_SESSION'}));await p;assert.equal(s.saved().token,'new')})
test('confirmed binding refreshes token and excludes token from view',async()=>{const s=setup();const p=s.session.restore();s.resolve({name:'队员',bindingStatus:'bound',refreshedToken:'approved-token'});await p;assert.equal(s.session.current().bindingStatus,'bound');assert.equal(s.session.current().refreshedToken,undefined);assert.equal(s.session.getToken(),'approved-token')})

test('switching identity invalidates an older profile read',async()=>{const s=setup({switchRole:async()=>({token:'team-token',user:{role:'admin'}})});const old=s.session.restore();await s.session.switchRole('admin');s.resolve({role:'member',refreshedToken:'old-token'});await old;assert.equal(s.session.current().role,'admin');assert.equal(s.session.getToken(),'team-token')})
test('failed switch preserves current session',async()=>{const s=setup({switchRole:async()=>{throw new Error('network')}});await assert.rejects(()=>s.session.switchRole('admin'),/network/);assert.equal(s.session.getToken(),'old')})
