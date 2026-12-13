// Separate family names avoid Mini Program font registration/cache collisions.
// Keep the original family as regular for existing pages and name each real
// weight explicitly for Figma-critical surfaces. Unknown glyphs fall back.
const BASE = 'https://huge-ocelot-d9gufllb9595dcbcc-1527687074.tcloudbaseapp.com/static/fonts'
function loadFonts(globalData) {
 globalData.fontsLoaded=[]
 if(!wx.loadFontFace)return
 for(const [family,weight] of [['Noto Sans SC',400],['CBF Noto Regular',400],['CBF Noto Medium',500],['CBF Noto Bold',700]]) wx.loadFontFace({global:true,family,source:`url("${BASE}/noto-sc-${weight}.ttf")`,desc:{style:'normal',weight:'normal'},success(){globalData.fontsLoaded.push(family)},fail(){console.warn('[CBF1488] 字体暂不可用',family)}})
}
module.exports={loadFonts}
