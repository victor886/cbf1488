const {layout, back} = require('../../utils/layout')
const assets = require('../../utils/design-assets')
const session = require('../../utils/session')
Page({
  data: {layout:'', assets:assets['103-762'], reminderAssets:assets['105-834'], preview:false, agreed:false, loading:false, message:'', showAgreementSheet:false},
  onLoad() { this._active = true; this.setData({layout:layout(), preview:getApp().globalData.designPreview === true}) },
  onUnload() { this._active = false },
  goBack:back,
  toggleAgree() { if (!this.data.loading) this.setData({agreed:!this.data.agreed, message:''}) },
  showAgreement() { if (!this.data.loading) this.setData({showAgreementSheet:true}) },
  closeAgreement() { this.setData({showAgreementSheet:false}) },
  acceptAgreement() { this.setData({agreed:true, showAgreementSheet:false, message:''}) },
  showPrivacy() {
    if (this.data.preview) { this.showAgreement(); return }
    if (!wx.openPrivacyContract) { this.setData({message:'请升级微信后查看隐私保护指引'}); return }
    wx.openPrivacyContract({fail:() => { if(this._active) this.setData({message:'隐私保护指引暂不可用，请稍后重试'}) }})
  },
  login() {
    if (this.data.loading) return
    if (!this.data.agreed) { this.setData({message:'请先勾选用户协议与隐私政策'}); return }
    if (this.data.preview) {
      getApp().globalData.previewAccount = {name:'陈宇', initial:'陈', number:'07', position:'后卫', identity:'社区球员', phone:'138 **** 8888', attendance:15, spent:360, honors:3}
      back()
    }
  },
  async onGetPhoneNumber(event) {
    if (this.data.preview || this.data.loading || !this.data.agreed) return
    const detail = event.detail || {}
    if (!detail.code) {
      const cancelled = /deny|cancel/i.test(detail.errMsg || '')
      this.setData({message:cancelled ? '已取消手机号授权，可继续浏览' : Number(detail.errno) === 1400001 ? '手机号登录暂不可用，请稍后重试' : '手机号授权未完成，请稍后重试'})
      return
    }
    this.setData({loading:true, message:''})
    try {
      await session.login(detail.code)
      if (!this._active) return
      wx.showToast({title:'登录成功', icon:'success'})
      back()
    } catch (error) {
      if (this._active) this.setData({message:error.message || '登录失败，请重新授权'})
    } finally { if (this._active) this.setData({loading:false}) }
  }
})
