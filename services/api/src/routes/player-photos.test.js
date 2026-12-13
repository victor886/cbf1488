import assert from 'node:assert/strict'
import {createPublicRouter} from './public.js'
const member={id:'photo-player',name:'测试球员',number:'00',phone:'13900000000',nationalId:'must-not-leak',avatar:'https://example.test/avatar.jpg',photos:[{id:'portrait',title:'定妆照',url:'https://example.test/large.jpg',thumbUrl:'https://example.test/small.jpg',sourcePath:'private-local-file'}],sourcePhotoHashes:['private-hash']}
const repo={get:async(c,id)=>c==='members'&&id===member.id?member:null,list:async c=>c==='members'?[member]:[]}
const router=createPublicRouter(repo)
async function invoke(path,req){let result,error;const handler=router.stack.find(l=>l.route?.path===path).route.stack.at(-1).handle;await handler(req,{json(v){result=v}},e=>error=e);if(error)throw error;return result.data}
const publicView=await invoke('/members/:memberId',{params:{memberId:member.id}})
assert.equal(publicView.number,'00');assert.equal(publicView.photos[0].thumbUrl,member.photos[0].thumbUrl)
for(const sensitive of ['13900000000','must-not-leak','private-local-file','private-hash'])assert(!JSON.stringify(publicView).includes(sensitive))
const list=await invoke('/members',{query:{}})
assert(!JSON.stringify(list).includes('large.jpg'));assert(!JSON.stringify(list).includes('13900000000'))
const own=await invoke('/me/records',{auth:{id:member.id,role:'member'}})
assert.equal(own.photos.length,1);assert.equal(own.photos[0].url,member.photos[0].url);assert.equal(own.photos[0].thumbUrl,member.photos[0].thumbUrl)
await assert.rejects(()=>invoke('/me/records',{auth:{id:'visitor',role:'visitor'}}),{code:'MEMBER_ONLY'})
console.log('PASS player photo privacy, tiny list payload, original jersey string, own album and pending-binding gate')

const teamOwn=await invoke('/me/records',{auth:{id:member.id,accountId:'team-account',memberId:member.id,role:'admin'}})
assert.equal(teamOwn.photos[0].id,own.photos[0].id)
await assert.rejects(()=>invoke('/me/records',{auth:{id:'unbound-team',role:'admin',memberId:null}}),{code:'MEMBER_ONLY'})
console.log('PASS bound team role reads only its own member records; unbound team remains blocked')
