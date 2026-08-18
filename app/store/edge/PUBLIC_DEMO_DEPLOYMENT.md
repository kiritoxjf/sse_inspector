# 公网演示部署：Render

## 推荐原因

当前演示服务是一个 Node HTTP 服务，会持续返回 SSE 响应。Render Web Service 可直接运行该服务并提供 HTTPS 地址，无需改写为 Serverless 或 Worker。纯静态托管服务不适用于此演示。

项目根目录的 `render.yaml` 已配置：Render 以 `app` 为根目录，运行 `npm test` 后执行 `npm start`，并把 `/` 作为健康检查。

## 部署步骤

1. 将 `SSE Inspector` 项目目录推送到 GitHub 仓库。仓库可为私有，Render 只需被授权读取；公网演示地址本身必须公开且无需登录。
2. 登录 [Render Dashboard](https://dashboard.render.com/)，选择 **New** -> **Blueprint**，连接该 GitHub 仓库。
3. Render 会读取 `render.yaml`。将服务名称改为全局唯一名称，例如 `sse-inspector-demo-your-team`。
4. 开发验证可选择 **Free** 实例；它会在 15 分钟无访问后休眠，下次访问约需一分钟恢复，并受每月 750 免费实例小时限制。商店认证期间建议临时升级为 **Starter**，避免审核人员遇到冷启动或服务重启。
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

## 零成本替代方案

Cloudflare Workers Free 不会像 Render Free Web Service 一样按空闲时间休眠，当前包含每天 100,000 次请求额度，适合审核地址长期保持可访问。但它不能直接运行当前 Node HTTP 服务，需要将 `demo/server.mjs` 改写为 Worker 的流式 `Response` 实现。Railway 的免费计划只包含少量月度用量额度，不适合持续运行 Node SSE 服务。

## Cloudflare Workers 部署步骤

当前项目已经加入 `app/wrangler.toml` 和 `app/worker/index.js`，不需要再改写代码。

1. 注册或登录 [Cloudflare Dashboard](https://dash.cloudflare.com/)，选择 Workers & Pages，并确认账号使用 Workers Free 计划。
2. 确认本机有 pnpm；没有时可执行 `corepack enable`，或按 pnpm 官方文档安装。然后在 `app` 目录执行登录：

```powershell
npm run worker:login
```

浏览器会打开 Cloudflare 授权页面，完成后回到终端。

3. 先在本地启动 Worker：

```powershell
npm run worker:dev
```

默认地址通常为 `http://localhost:8787`。验证页面、SSE 和隐私页：

```text
http://localhost:8787/
http://localhost:8787/sse?count=8&delay=250
http://localhost:8787/privacy.html
```

4. 发布到 `workers.dev`：

```powershell
npm run worker:deploy
```

命令输出的地址类似：

```text
https://sse-inspector-demo.<your-subdomain>.workers.dev
```

5. 在地址后追加 `/`、`/privacy.html` 和 `/sse?count=8&delay=250`，确认都能访问后，将 Worker 首页填入认证说明的 Test URL，将 `/privacy.html` 填入 Privacy policy URL。

如果 `sse-inspector-demo` 已被当前账号占用，修改 `app/wrangler.toml` 的 `name` 后重新执行部署。Worker Free 适合这个低流量审核演示；注意每日 100,000 请求和 Worker 单次 CPU 限制，演示服务的 SSE 等待时间不会产生高 CPU 计算。
