# match-detail

Figma 节点：`183:976 / 187:1447 / 187:1831 / 183:1582`。

比赛详情、报名状态、弹窗、照片说明、待公布和已公布赛果。报名预览只修改内存；生产写接口未接入。

入口文件 `index.js` 管理数据与交互，`index.wxml` / `index.wxss` 管理原生布局。原始资源通过 `utils/design-assets.js` 引用。全局验收与预览边界见 [DESIGN.md](../../DESIGN.md)。
