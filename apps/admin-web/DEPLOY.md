# 管理后台部署说明

## 本地开发

在仓库根目录运行 `npm install`、`npm run dev:api` 和 `npm run dev:admin`。开发期 API 默认是 `http://localhost:1488/api`，使用本地演示数据；不要将演示登录发布到生产环境。

## 生产目标

管理后台静态文件计划部署到 Lighthouse Nginx，不再部署新的 CloudBase 静态站。构建命令：

```bash
npm run build:admin
```

构建输出位于 `apps/admin-web/dist/`。生产 API 基址为 `https://api.cbf1488.cn/api`，通过 `EXPO_PUBLIC_API_BASE` 写入应用配置。**管理后台尚未部署到 Lighthouse，生产 API 目前也没有管理员认证和管理写入路由**；这两项完成前，不要开放生产管理入口。

正式部署前需核实 Nginx 静态站点 root、HTTPS 域名、管理 API 所需路由和服务端管理员鉴权；完成后验证静态资源加载、未授权请求拒绝、管理员读取及受控写入，再记录部署版本。

## 历史 CloudBase 测试站

2026-11-12 的 CloudBase 静态站和 API 测试地址只作为迁移历史记录。不要继续向该站点发布，也不要在 Lighthouse 正式部署完成前删除旧站点或相关数据。

## 媒体与登录

小程序队员媒体使用 `https://cdn.cbf1488.cn`。管理后台不得持有 COS/CDN 密钥。正式管理员登录仍未接入，不能使用生产演示登录。

每次部署状态、验证结果和回滚信息记录在仓库根目录 [RELEASE.md](../../RELEASE.md)。
