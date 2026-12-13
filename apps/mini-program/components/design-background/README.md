# 设计背景

Figma 183:671 / 103:738 的原始 glow SVG，不自行重绘。SVG 含 76px 模糊外延，位置需计入外延。390px 设计坐标按 750/390 转为 rpx。

`frame` 选择 Figma 页面资源，`theme` 控制 profile / leaderboard 的底色。赛果对阵页额外使用原始 Dark Gradient SVG，切勿复用活动页背景替代。
