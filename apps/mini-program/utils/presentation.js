const assets = require('./design-assets')
const staticHost = 'https://huge-ocelot-d9gufllb9595dcbcc-1527687074.tcloudbaseapp.com'
function media(value, fallback = '') {
 if (!value) return fallback
 if (/^(https:\/\/|cloud:\/\/)/.test(value)) return value
 if (value.startsWith('/assets/figma/')) return value
 if (value.startsWith('/static/')) return staticHost + value
 return fallback
}
function parts(value) {
 const timestamp = Date.parse(value)
 if (!Number.isFinite(timestamp)) return null
 const d = new Date(timestamp + 8 * 3600000)
 return {year:d.getUTCFullYear(),month:d.getUTCMonth()+1,day:d.getUTCDate(),weekday:'日一二三四五六'[d.getUTCDay()],hour:String(d.getUTCHours()).padStart(2,'0'),minute:String(d.getUTCMinutes()).padStart(2,'0')}
}
function date(value,short=false) {
 const p=parts(value);if(!p)return '待确认'
 return short ? `${p.month}月${p.day}日 ${p.hour}:${p.minute}` : `${p.year}年${p.month}月${p.day}日 ${p.hour}:${p.minute}`
}
function match(record) {
 const p=parts(record.startAt),end=parts(record.endAt)
 const signups=(record.signups||[]).map(member)
 return {...record,signups,roster:signups.slice(0,3),rosterPreview:signups.slice(0,4),rosterNames:signups.slice(0,2).map(p=>p.name).join('、'),cover:media(record.coverUrl,assets['183-671'].img),dateLabel:date(record.startAt),dayLabel:p?`${p.month}月${p.day}日`:'待确认',timeLabel:p?`${p.month}月${p.day}日 周${p.weekday} ${p.hour}:${p.minute}${end?'–'+end.hour+':'+end.minute:''}`:'待确认',deadlineLabel:date(record.signupDeadline,true),statusLabel:{upcoming:'未开始',live:'比赛中',completed:'已结束'}[record.status]||'',tags:record.tags||[],images:(record.images||[]).map(url=>media(url)).filter(Boolean)}
}
function member(record) { return {...record,initial:(record.name||'队员').slice(0,1),avatar:media(record.avatar),isNew:record.position==='新队员',rankLabel:record.rank?String(record.rank).padStart(2,'0'):''} }
function season() {
 const p=parts(new Date().toISOString()),spring=p.month>=3&&p.month<=8,year=p.month<=2?p.year-1:p.year
 return {key:`${year}-${spring?'spring':'fall'}`,label:`${year} ${spring?'春':'秋'}季赛`}
}
module.exports={media,parts,date,match,member,season}
