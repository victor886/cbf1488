// Runs against CloudBase + the native simulator. Never creates a local API or DB.
import '../src/load-env.js'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import crypto from 'node:crypto'
import {createRequire} from 'node:module'
import {config} from '../src/config.js'
import {CloudBaseRepository} from '../src/storage/cloudbase-repository.js'
const require=createRequire(import.meta.url)
const run='qa_create_'+crypto.randomBytes(6).toString('hex')
const repo=new CloudBaseRepository(config.cloudbaseEnvId,config.cloudbaseApiKey)
assert.equal(config.cloudbaseEnvId,'huge-ocelot-d9gufllb9595dcbcc')
const journal=new URL('../../../.local/create-match-test.json',import.meta.url)
fs.writeFileSync(journal,JSON.stringify({run}),{mode:0o600})
let mini
const wait=ms=>new Promise(r=>setTimeout(r,ms))
try {
 mini=await require('miniprogram-automator').connect({wsEndpoint:process.env.MINI_AUTOMATION_URL||'ws://127.0.0.1:9434'})
 let page=await mini.reLaunch('/pages/matches/index');await wait(1300)
 assert.equal(await mini.evaluate(function(){return getCurrentPages()[0].getTabBar().data.team}),true,'测试前请在已登录账号保留队务身份')
 await mini.evaluate(function(){getCurrentPages()[0].getTabBar().createMatch()});await wait(1000)
 page=await mini.currentPage();assert.equal(page.path,'pages/create-match/index');assert((await page.data()).ready)
 await page.callMethod('next');assert((await page.data()).error)
 await mini.evaluate(function(title){const p=getCurrentPages().slice(-1)[0];p.setData({'form.title':title,'form.location':'自动化测试场地','form.maxPlayers':'20'});p.openTime()},run)
 await page.callMethod('confirmTime');assert.equal((await page.data()).step,'basic')
 await page.callMethod('next');assert.equal((await page.data()).step,'content')
 await wait(700);await mini.screenshot({path:'/tmp/cbf-create-content.png'})
 await mini.evaluate(function(video){const p=getCurrentPages().slice(-1)[0];const path=wx.env.USER_DATA_PATH+'/qa-create.png';wx.getFileSystemManager().writeFileSync(path,'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jB2kAAAAASUVORK5CYII=','base64');p.setData({images:[{path,size:68}],'form.description':'自动化云端流程验证，测试后删除'});if(video){const videoPath=wx.env.USER_DATA_PATH+'/qa-create.mp4';wx.getFileSystemManager().writeFileSync(videoPath,video,'base64');p.setData({video:{path:videoPath,size:1024}})}p.preview()},process.env.QA_VIDEO_FIXTURE?fs.readFileSync(process.env.QA_VIDEO_FIXTURE).toString('base64'):'')
 await wait(700);await mini.screenshot({path:'/tmp/cbf-create-preview.png'})
 const requestId=await mini.evaluate(function(){return getCurrentPages().slice(-1)[0].requestId})
 await mini.evaluate(async function(){const p=getCurrentPages().slice(-1)[0];await Promise.all([p.publish(),p.publish()])})
 await wait(1700);page=await mini.currentPage();const state=await page.data();assert.equal(page.path,'pages/matches/index',state.error)
 const matches=(await repo.list('matches')).filter(m=>m.title===run)
 assert.equal(matches.length,1,'重复点击只能创建一场比赛')
 assert.equal(matches[0].images.length,1);assert(matches[0].images[0].includes('/match-drafts/'))
 if(process.env.QA_VIDEO_FIXTURE){assert(matches[0].videoUrl.endsWith('.mp4'));const video=await fetch(matches[0].videoUrl);assert(video.ok);assert.match(video.headers.get('content-type'),/video/)}
 assert(state.visibleMatches.some(m=>m.id===matches[0].id),'发布后活动列表立即显示')
 const response=await fetch(matches[0].images[0]);assert(response.ok);assert((await response.arrayBuffer()).byteLength>0)
 // Retry the same request after publication to verify cloud idempotency through the BFF.
 const retried=await mini.evaluate(async function(record){const result=await require('utils/cloud-api').createMatch(record);return result.id}, {...matches[0],requestId})
 assert.equal(retried,matches[0].id)
 assert.equal((await repo.list('matches')).filter(m=>m.title===run).length,1)
 const protectedMedia=await mini.evaluate(async function(url){try{await require('utils/cloud-api').discardMedia(url);return 'unexpected'}catch(error){return error.code}},matches[0].images[0])
 assert.equal(protectedMedia,'MEDIA_IN_USE')
 console.log('PASS native team + entry, validation, date selection, optional media, preview, CloudBase upload/function/PG creation, duplicate tap, refreshed list')
} finally {
 let failures=0
 const matches=(await repo.list('matches')).filter(m=>m.title===run)
 const urls=new Set(matches.flatMap(m=>[...(m.images||[]),m.videoUrl].filter(Boolean)))
 if(mini){try{const draft=await mini.evaluate(function(){const p=getCurrentPages().slice(-1)[0];return p.uploaded?[...p.uploaded]:[]});for(const url of draft)urls.add(url)}catch{}}
 for(const match of matches){const url=new URL(repo.baseUrl);url.searchParams.set('collection','eq.matches');url.searchParams.set('id','eq.'+match.id);const r=await fetch(url,{method:'DELETE',headers:{authorization:'Bearer '+config.cloudbaseApiKey}});if(!r.ok)failures++}
 for(const url of urls){const r=await fetch(url,{method:'DELETE',headers:{authorization:'Bearer '+config.cloudbaseApiKey}});if(!r.ok&&r.status!==404)failures++}
 if(mini){try{await mini.evaluate(function(){for(const name of ['qa-create.png','qa-create.mp4'])try{wx.getFileSystemManager().unlinkSync(wx.env.USER_DATA_PATH+'/'+name)}catch{}});await mini.reLaunch('/pages/matches/index')}finally{await mini.disconnect()}}
 assert.equal(failures,0,'测试清理失败，请查看本地测试日志')
 assert.equal((await repo.list('matches')).filter(m=>m.title===run).length,0)
 fs.unlinkSync(journal)
 console.log('CLEANUP PASS — isolated test matches and media removed; real account and players preserved')
}
