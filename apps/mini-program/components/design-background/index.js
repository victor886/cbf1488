const assets = require('../../utils/design-assets')
Component({
 properties: { theme: { type: String, value: 'default' }, frame: { type: String, value: '183-671' } },
 data: { base: assets['183-671'], profile: assets['103-738'] },
 observers: { frame(value) { const source=assets[value]; if(source)this.setData({base:source,profile:source}) } }
})
