# Noto Sans SC

Figma 使用 Noto Sans SC 400/500/700。这里为当前小程序界面文字、数字和标点的字体子集（每个约 115 KB），来源 Google Fonts `Noto Sans SC`，授权见 OFL.txt。未覆盖的动态姓名字符使用系统字体回退；系统状态栏、微信胶囊保持原生字体。

随管理后台 static 资源发布到 CloudBase Hosting，小程序通过 `wx.loadFontFace` 全局加载，无需在小程序包中重复打包。新增界面文字时需重新生成相应子集并验证。
