function layout() {
 const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
 return `--status-height:${info.statusBarHeight || 20}px;`
}
function back() { if (getCurrentPages().length > 1) wx.navigateBack(); else wx.switchTab({url:'/pages/matches/index'}) }
module.exports = { layout, back }
