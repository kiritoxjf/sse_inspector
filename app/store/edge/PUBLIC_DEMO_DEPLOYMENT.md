# 公网演示部署：Render

## 推荐原因

当前演示服务是一个 Node HTTP 服务，会持续返回 SSE 响应。Render Web Service 可直接运行该服务并提供 HTTPS 地址，无需改写为 Serverless 或 Worker。纯静态托管服务不适用于此演示。

项目根目录的 `render.yaml` 已配置：Render 以 `app` 为根目录，运行 `npm test` 后执行 `npm start`，并把 `/` 作为健康检查。

## 部署步骤

1. 将 `SSE Inspector` 项目目录推送到 GitHub 仓库。仓库可为私有，Render 只需被授权读取；公网演示地址本身必须公开且无需登录。
2. 登录 [Render Dashboard](https://dashboard.render.com/)，选择 **New** -> **Blueprint**，连接该 GitHub 仓库。
3. Render 会读取 `render.yaml`。将服务名称改为全局唯一名称，例如 `sse-inspector-demo-your-team`。
4. 选择在审核期内不会休眠的实例方案。免费或试用实例可能休眠，不适合作为商店认证测试地址。
5. 部署完成后记录地址，例如 `https://sse-inspector-demo-your-team.onrender.com`。
6. 访问以下地址确认服务可用：

```text
https://<service>.onrender.com/
https://<service>.onrender.com/sse?count=8&delay=250
https://<service>.onrender.com/privacy.html
```

首页可分别触发原生 EventSource 与 POST Fetch SSE。`/privacy.html` 是准备提交到 Partner Center 的隐私政策页面。

## 提交前替换项

| Partner Center 字段 | 填写值 |
| --- | --- |
| Notes for certification: Test URL | `https://<service>.onrender.com/` |
| Privacy policy URL | `https://<service>.onrender.com/privacy.html` |
| Website | `https://<service>.onrender.com/` 或正式产品网站 |

部署前必须把 `demo/public/privacy.html` 中的联系信息替换为真实支持邮箱或支持页面。每次修改扩展包后需要重新运行 `npm run package:edge` 并上传新的 ZIP。
