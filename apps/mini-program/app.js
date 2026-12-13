const { getClient } = require('./utils/cloudbase')

App({
  globalData: {
    cloudReady: false
  },
  onLaunch(options = {}) {
    require('./utils/fonts').loadFonts(this.globalData)
    const account = wx.getAccountInfoSync()
    this.globalData.designPreview = account.miniProgram.envVersion === 'develop' && options.query?.designPreview === '1'
    if (this.globalData.designPreview) console.info('[CBF1488] Figma 设计预览：仅内存数据，不访问云端')
    // 独立 CloudBase 账号的环境由 JS SDK 连接，身份在首次请求时静默获取。
    try {
      getClient()
      this.globalData.cloudReady = true
    } catch {
      this.globalData.cloudReady = false
    }
    wx.setNavigationBarColor({
      frontColor: '#ffffff',
      backgroundColor: '#0b1531',
      animation: { duration: 0, timingFunc: 'linear' }
    })
  }
})
