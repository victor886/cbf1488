const api = require('../../utils/cloud-api')
const present = require('../../utils/presentation')
const {layout} = require('../../utils/layout')
const filters = [
  { key: 'all', label: '全部' },
  { key: 'upcoming', label: '未开始' },
  { key: 'live', label: '比赛中' },
  { key: 'completed', label: '已结束' }
]

Page({
  data: { layout: '', filter: 'all', filters, keyword: '', matches: [], visibleMatches: [], loading: true, error: '' },
  onShow() {
    const tab = this.getTabBar && this.getTabBar()
    if (tab) tab.setData({ selected: 0 })
    if(getApp().globalData.createdMatchId){this.setData({filter:'all',keyword:''});delete getApp().globalData.createdMatchId}
    if(this.initialized)this.loadMatches()
  },
  onLoad() { this.initialized=true;this.setData({layout:layout()}); this.loadMatches() },
  onPullDownRefresh() { this.loadMatches().finally(() => wx.stopPullDownRefresh()) },
  async loadMatches() {
    this.setData({ loading: true, error: '' })
    const request = this.request = (this.request || 0) + 1
    try {
      const matches = (await api.matches(this.data.filter)).map(present.match)
      if (request !== this.request) return
      this.setData({ matches, loading: false }, () => this.filterMatches())
    } catch (error) {
      if (request !== this.request) return
      this.setData({ matches: [], visibleMatches: [], loading: false, error: error.message })
    }
  },
  chooseFilter(event) {
    const filter = event.currentTarget.dataset.key
    if (filter === this.data.filter) return
    this.setData({ filter }, () => this.loadMatches())
  },
  search(event) {
    this.setData({ keyword: event.detail.value }, () => this.filterMatches())
  },
  filterMatches() {
    const keyword = this.data.keyword.trim().toLocaleLowerCase()
    const visibleMatches = this.data.matches.filter(item => `${item.title} ${item.location}`.toLocaleLowerCase().includes(keyword))
    this.setData({ visibleMatches })
  },
  openMatch(event) {
    wx.navigateTo({ url: `/pages/match-detail/index?id=${encodeURIComponent(event.currentTarget.dataset.id)}` })
  },
  retry() { this.loadMatches() }
})
