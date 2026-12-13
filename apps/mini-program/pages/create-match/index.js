const api = require('../../utils/cloud-api')
const session = require('../../utils/session')
const { layout, back } = require('../../utils/layout')
const date = value => new Date(value).toISOString().slice(0, 10)
const instant = (day, time) => `${day}T${time}:00+08:00`
const display = value => value ? Number(value.slice(5,7)) + '月' + Number(value.slice(8,10)) + '日 ' + value.slice(11,16) : ''
const dayLabel = value => { const d = new Date(value + 'T00:00:00Z'); return d.getUTCFullYear() + '年' + (d.getUTCMonth()+1) + '月' + d.getUTCDate() + '日 周' + '日一二三四五六'[d.getUTCDay()] }
const API_BASE = 'https://huge-ocelot-d9gufllb9595dcbcc-1527687074.ap-shanghai.app.tcloudbase.com/api'

function validate(form, now = Date.now()) {
  if (!form.title.trim() || !form.location.trim() || !form.startAt || !form.endAt || !form.signupDeadline || !/^\d+$/.test(String(form.maxPlayers)) || Number(form.maxPlayers) < 2 || Number(form.maxPlayers) > 500) return '请完善比赛名称、时间、地点和人数（2–500人）'
  if (!Number.isFinite(Date.parse(form.startAt)) || !Number.isFinite(Date.parse(form.endAt)) || !Number.isFinite(Date.parse(form.signupDeadline))) return '请选择有效的比赛和截止时间'
  if (Date.parse(form.startAt) <= now) return '比赛开始时间必须晚于当前时间'
  if (Date.parse(form.endAt) <= Date.parse(form.startAt)) return '结束时间必须晚于开始时间'
  if (Date.parse(form.signupDeadline) > Date.parse(form.startAt)) return '报名截止时间不能晚于比赛开始时间'
  if (Date.parse(form.signupDeadline) <= now) return '报名截止时间必须晚于当前时间'
  return ''
}

Page({
  data: { layout: '', ready: false, step: 'basic', title: '新建比赛', error: '', busy: false, progress: '', published: false, form: { title: '', location: '', maxPlayers: '', startAt: '', endAt: '', signupDeadline: '', description: '', tags: ['5人制', '均衡分组', '新人友好'] }, timeText: '', deadlineText: '', images: [], video: null, picker: { day: '', start: '19:30', endDay: '', end: '21:30', deadlineDay: '', deadline: '18:30' }, dayLabel:'', shortcuts:['18:30','19:30','20:30'] },
  async onLoad() {
    this.setData({ layout: layout(), today: date(Date.now() + 8 * 3600000) })
    this.requestId = 'mini_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 12)
    try {
      const account = await session.restore()
      if (account?.role !== 'admin') { wx.showToast({ title: '请先切换为队务身份', icon: 'none' }); back(); return }
      this.setData({ ready: true })
    } catch (error) { this.setData({ error: error.message }) }
  },
  input(e) { if (this.data.busy) return; this.setData({ ['form.' + e.currentTarget.dataset.field]: e.detail.value, error: '' }); this.dirty = true },
  openTime(e) {
    this.previousStep = this.data.step
    this.deadlineOnly = e?.currentTarget?.dataset?.kind === 'deadline'
    const p = this.data.picker
    const day = p.day || date(Date.now() + 32 * 3600000)
    this.setData({ step: 'time', title: this.deadlineOnly ? '选择报名截止时间' : '选择比赛时间', error: '', dayLabel:dayLabel(day), picker: { ...p, day, endDay: p.endDay || day, deadlineDay: p.deadlineDay || day } })
  },
  pick(e) { const field=e.currentTarget.dataset.field, value=e.detail.value, changes={ ['picker.'+field]:value, error:'' };if(field==='day'){changes.dayLabel=dayLabel(value);if(this.data.picker.endDay===this.data.picker.day)changes['picker.endDay']=value;if(this.data.picker.deadlineDay===this.data.picker.day)changes['picker.deadlineDay']=value}this.setData(changes);this.dirty=true },
  quickTime(e) { const start=e.currentTarget.dataset.time;const minutes=Number(start.slice(0,2))*60+Number(start.slice(3))+120;const end=String(Math.floor(minutes/60)%24).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');this.setData({'picker.start':start,'picker.end':end}) },
  confirmTime() {
    const p = this.data.picker
    const form = { ...this.data.form, startAt: instant(p.day, p.start), endAt: instant(p.endDay, p.end), signupDeadline: instant(p.deadlineDay, p.deadline) }
    const error = Date.parse(form.endAt) <= Date.parse(form.startAt) ? '结束时间必须晚于开始时间' : Date.parse(form.signupDeadline) > Date.parse(form.startAt) ? '报名截止时间不能晚于比赛开始时间' : Date.parse(form.signupDeadline) <= Date.now() ? '报名截止时间必须晚于当前时间' : ''
    if (error) { this.setData({ error }); return }
    this.setData({ form, step: 'basic', title: '新建比赛', error: '', timeText: `${display(form.startAt)} – ${form.startAt.slice(0,10)===form.endAt.slice(0,10)?form.endAt.slice(11,16):display(form.endAt)}`, deadlineText: display(form.signupDeadline) })
  },
  next() {
    const error = validate(this.data.form)
    if (error) { this.setData({ error }); return }
    this.setData({ step: 'content', title: '补充比赛信息', error: '' })
  },
  preview() { this.setData({ step: 'preview', title: '发布预览', error: '' }) },
  async chooseImage() {
    if (this.data.images.length >= 9) return
    try {
      const result = await wx.chooseMedia({ count: 9 - this.data.images.length, mediaType: ['image'], sizeType: ['compressed'] })
      const images = result.tempFiles.map(file => ({ path: file.tempFilePath, size: file.size }))
      if (images.some(file => file.size > 24 * 1024 * 1024)) throw new Error('单张图片不能超过24MB')
      this.setData({ images: [...this.data.images, ...images], error: '' }); this.dirty = true
    } catch (error) { if (!/cancel/.test(error.errMsg || '')) this.setData({ error: error.message || '选择图片失败，请重试' }) }
  },
  async chooseVideo() {
    try {
      const result = await wx.chooseMedia({ count: 1, mediaType: ['video'], maxDuration: 60, sizeType: ['compressed'] })
      const file = result.tempFiles[0]
      if (file.size > 24 * 1024 * 1024) throw new Error('视频不能超过24MB，请压缩后选择')
      this.setData({ video: { path: file.tempFilePath, size: file.size }, error: '' }); this.dirty = true
    } catch (error) { if (!/cancel/.test(error.errMsg || '')) this.setData({ error: error.message || '选择视频失败，请重试' }) }
  },
  removeImage(e) { if (!this.data.busy) this.setData({ images: this.data.images.filter((_, i) => i !== Number(e.currentTarget.dataset.index)) }) },
  removeVideo() { if (!this.data.busy) this.setData({ video: null }) },
  upload(file) {
    if (file.url) return Promise.resolve(file.url)
    return new Promise((resolve, reject) => wx.uploadFile({ url: API_BASE + '/admin/uploads', filePath: file.path, name: 'file', header: { authorization: 'Bearer ' + session.getToken() }, timeout: 60000,
      success: response => { try { const data = JSON.parse(response.data); if (response.statusCode >= 400 || !data.ok) throw new Error(data.error?.message || '上传失败'); file.url = data.data.url; this.uploaded.add(file.url); resolve(file.url) } catch (error) { reject(error) } },
      fail: () => reject(new Error('媒体上传失败，请检查网络后重试'))
    }))
  },
  async publish() {
    if (this.data.busy || this.published) return
    const error = validate(this.data.form)
    if (error) { this.setData({ step: 'basic', title: '新建比赛', error }); return }
    this.setData({ busy: true, error: '', progress: '正在发布…' })
    this.uploaded = this.uploaded || new Set()
    try {
      const images = []
      for (const image of this.data.images) { this.setData({ progress: `正在上传图片 ${images.length + 1}/${this.data.images.length}` }); images.push(await this.upload(image)) }
      this.setData({ progress: this.data.video ? '正在上传视频…' : '正在发布…' })
      const videoUrl = this.data.video ? await this.upload(this.data.video) : ''
      const match = await api.createMatch({ ...this.data.form, maxPlayers: Number(this.data.form.maxPlayers), images, coverUrl: images[0] || '', videoUrl, requestId: this.requestId })
      this.published = true
      this.setData({ published: true })
      this.publishedId = match.id
      // Only unused uploads may be discarded; the server also protects referenced media.
      const used = new Set([...(match.images || []), match.coverUrl, match.videoUrl])
      for (const url of this.uploaded) if (!used.has(url)) await api.discardMedia(url).catch(() => {})
      getApp().globalData.createdMatchId = match.id
      wx.switchTab({ url: '/pages/matches/index', success: () => wx.showToast({ title: '发布成功', icon: 'success' }), fail: () => this.setData({ error: '比赛已发布，请返回活动列表查看', progress: '已发布' }) })
    } catch (error) { this.setData({ error: error.message || '发布失败，请重试' }) }
    finally { this.setData({ busy: false }) }
  },
  async goBack() {
    if (this.data.busy) return
    if (this.published) { wx.switchTab({ url: '/pages/matches/index' }); return }
    const previous = { preview: ['content', '补充比赛信息'], content: ['basic', '新建比赛'], time: ['basic', '新建比赛'] }[this.data.step]
    if (previous) { this.setData({ step: previous[0], title: previous[1], error: '' }); return }
    if (this.dirty) { const result = await wx.showModal({ title: '放弃新建比赛？', content: '已填写的内容尚未发布。', confirmText: '放弃', cancelText: '继续编辑' }); if (!result.confirm) return }
    back()
  },
  onUnload() { if (!this.published) for (const url of this.uploaded || []) api.discardMedia(url).catch(() => {}) }
})
