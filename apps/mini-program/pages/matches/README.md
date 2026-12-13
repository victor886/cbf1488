# matches

Figma 节点：`183:671`。

活动列表、封面、报名头像、搜索、状态筛选。`cloud-api.matches` 读取数据，关键词在本地过滤。

入口文件 `index.js` 管理数据与交互，`index.wxml` / `index.wxss` 管理原生布局。原始资源通过 `utils/design-assets.js` 引用。全局验收与预览边界见 [DESIGN.md](../../DESIGN.md)。
