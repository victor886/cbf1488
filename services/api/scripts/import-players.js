// Explicit production import. Default is read-only plan; --apply writes only this manifest.
import '../src/load-env.js'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import assert from 'node:assert/strict'
import {config} from '../src/config.js'
import {CloudBaseRepository} from '../src/storage/cloudbase-repository.js'
const root=path.resolve(import.meta.dirname,'../../..')
const source=JSON.parse(fs.readFileSync(path.join(root,'.local/players-import/manifest.json')))
const repo=new CloudBaseRepository(config.cloudbaseEnvId,config.cloudbaseApiKey)
const env='huge-ocelot-d9gufllb9595dcbcc'
assert.equal(config.cloudbaseEnvId,env)
const apply=process.argv.includes('--apply')
const journalPath=path.join(root,'.local/players-import/import-journal.json')
const journal=fs.existsSync(journalPath)?JSON.parse(fs.readFileSync(journalPath)):{environment:env,objects:[],members:[],createdAt:new Date().toISOString()}
assert.equal(journal.environment,env)
const save=()=>fs.writeFileSync(journalPath,JSON.stringify(journal,null,2),{mode:0o600})
async function safeFetch(url,options={}) {
 for(let attempt=0;attempt<2;attempt++){try{const r=await fetch(url,options);if(attempt===0&&(r.status===429||r.status>=500)){await new Promise(resolve=>setTimeout(resolve,600));continue}return r}catch(error){if(attempt===1)throw error;await new Promise(resolve=>setTimeout(resolve,600))}}
}
const existing=await repo.list('members')
const numbers=new Set(),phones=new Set()
for(const p of source.players){assert(p.name&&p.number&&/^1[3-9]\d{9}$/.test(p.phone)&&p.sources.length);assert(!phones.has(p.phone),'Duplicate roster phone');phones.add(p.phone);assert(!numbers.has(p.number),'Duplicate import jersey number');numbers.add(p.number);const conflict=existing.find(e=>e.id!==p.id&&(e.phone===p.phone||e.name===p.name));assert(!conflict,'Existing player conflict; review before applying')}
if(!apply){console.log(JSON.stringify({environment:env,mode:'plan',players:source.players.length,existing:existing.length,photos:source.players.reduce((n,p)=>n+p.sources.length,0)}));process.exit()}
async function upload(v,kind){
 const bytes=fs.readFileSync(path.join(root,v.path));const hash=crypto.createHash('sha256').update(bytes).digest('hex');assert.equal(hash,v.sha256,'Processed image changed; prepare manifest again')
 const key=`roster/v1/${hash}-${kind}.jpg`,url=`https://${env}.api.tcloudbasegateway.com/v1/storages/object/cbf1488-media/${key}`
 const probe=await safeFetch(url,{method:'HEAD',signal:AbortSignal.timeout(15000)})
 if(probe.status===404){
  // Persist intent before writing, to allow precise recovery of partial uploads.
  if(!journal.objects.some(o=>o.key===key)){journal.objects.push({key,url,created:true,uploaded:false});save()}
  const response=await fetch(url,{method:'POST',headers:{authorization:`Bearer ${config.cloudbaseApiKey}`,'content-type':'image/jpeg','x-upsert':'false','cache-control':'public,max-age=31536000,immutable'},body:bytes,signal:AbortSignal.timeout(30000)})
  if(!response.ok)throw new Error('Object upload failed: '+response.status)
 }else if(!probe.ok)throw new Error('Object check failed: '+probe.status)
 const previouslyVerified=journal.objects.find(o=>o.key===key&&o.uploaded)
 if(previouslyVerified&&probe.ok&&Number(probe.headers.get('content-length'))===bytes.length)return url
 const read=await safeFetch(url,{signal:AbortSignal.timeout(20000)});assert(read.ok);const remote=Buffer.from(await read.arrayBuffer());assert.equal(crypto.createHash('sha256').update(remote).digest('hex'),hash,'Uploaded image mismatch')
 const entry=journal.objects.find(o=>o.key===key);if(entry){entry.uploaded=true;save()}
 return url
}
const teamPhoto={id:'team-photo',thumbUrl:await upload(source.team.thumb,'thumb'),url:await upload(source.team.display,'display'),title:'球队合照',kind:'team'}
for(const p of source.players){
 const photos=[];let avatar
 for(const s of p.sources){const photo={id:s.sha256.slice(0,20),thumbUrl:await upload(s.variants.thumb,'thumb'),url:await upload(s.variants.display,'display'),title:'定妆照',kind:'portrait'};photos.push(photo);if(s.sha256===p.avatarSource)avatar=await upload(s.variants.avatar,'avatar')}
 assert(avatar)
 const record={id:p.id,name:p.name,number:p.number,phone:p.phone,teamId:'team_cbf1488',position:'',avatar,photos:[...photos,teamPhoto],rosterSource:'players_info_v1',sourcePhotoHashes:p.sources.map(s=>s.sha256),importedAt:new Date().toISOString()}
 const old=await repo.get('members',p.id)
 if(old){assert.equal(old.rosterSource,'players_info_v1');await repo.mutate('members',p.id,current=>({...current,...record,importedAt:current.importedAt}))}
 else{journal.members.push({id:p.id,created:true,inserted:false});save();await repo.insert('members',record)}
 const entry=journal.members.find(x=>x.id===p.id);if(entry){entry.inserted=true;save()}
 console.log('IMPORTED',p.name,'#'+p.number,photos.length,'portraits')
}
const team={id:'team_cbf1488',name:'CBF1488',photo:teamPhoto,rosterSource:'players_info_v1'}
const priorTeam=await repo.get('teams',team.id)
if(priorTeam){assert.equal(priorTeam.rosterSource,'players_info_v1','Existing team conflict');await repo.mutate('teams',team.id,current=>({...current,...team}))}else await repo.insert('teams',team)
journal.completedAt=new Date().toISOString();save()
console.log(JSON.stringify({imported:source.players.length,objects:journal.objects.length,environment:env}))
