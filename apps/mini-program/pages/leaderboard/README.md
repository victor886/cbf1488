# leaderboard

Figma 节点：`7:102`。

赛季与周期筛选、统计、固定高度排名滚动区。`cloud-api.leaderboard` 读取数据，忽略已经过期的筛选请求。

入口文件 `index.js` 管理数据与交互，`index.wxml` / `index.wxss` 管理原生布局。原始资源通过 `utils/design-assets.js` 引用。全局验收与预览边界见 [DESIGN.md](../../DESIGN.md)。
