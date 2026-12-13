# member-detail

Figma 节点：`8:88`。

队员档案、出勤列表、视频。视频仅在 API 返回视频地址时真实播放，设计预览使用稿件播放占位。

正文使用独立 `scroll-view`。390×844 设计基准下视口位于 y=110、有效高度 626，底部保留 16px 间距给固定导航，长记录不推动导航或标题。

入口文件 `index.js` 管理数据与交互，`index.wxml` / `index.wxss` 管理原生布局。原始资源通过 `utils/design-assets.js` 引用。全局验收与预览边界见 [DESIGN.md](../../DESIGN.md)。
