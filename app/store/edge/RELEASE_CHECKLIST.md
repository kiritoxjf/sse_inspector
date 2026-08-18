# Edge 发布清单

## 发布门槛

- [ ] 在 Edge Stable 中重新加载扩展并验证原生 EventSource 捕获。
- [ ] 在 Edge Stable 中验证 POST fetch SSE 捕获、JSON 预览、复制、导出和“默认展开全部”。
- [ ] 验证 DevTools 与 `debugger` 权限共存，停止捕获和关闭面板后会解除附加。
- [ ] 在 Chrome Stable 中完成同一轮兼容性验证，若计划同步发布 Chrome Web Store。
- [ ] 部署无登录、HTTPS 的 SSE 演示页面，并替换认证说明中的测试 URL。
- [ ] 将隐私政策托管到稳定 HTTPS 地址，替换 `PRIVACY_POLICY.md` 中的联系信息。
- [ ] 提供真实的支持邮箱或支持页面。
- [ ] 截取运行中扩展的商店截图。

## 打包前检查

- [ ] `manifest.json` 中的版本号已递增。
- [ ] `manifest.json` 中声明的图标文件存在。
- [ ] ZIP 根目录直接包含 `manifest.json`，而非外层 `extension` 目录。
- [ ] ZIP 不包含 `demo`、`test`、`store`、`release`、开发文档或本地配置。
- [ ] 不包含远程脚本、`eval`、开发密钥、日志、令牌或用户数据。
- [ ] `npm test` 全部通过。

## Partner Center 填写项

- [ ] 注册 Microsoft Edge Program 开发者账户。
- [ ] 选择发布可见性、市场和 Developer tools 分类。
- [ ] 上传 ZIP 包、300 x 300 商店图标和真实截图。
- [ ] 粘贴商店短描述、完整描述和搜索词。
- [ ] 为 `debugger` 权限填写最小权限说明。
- [ ] 声明不使用远程代码。
- [ ] 如实声明数据处理方式，并填写公开隐私政策 URL。
- [ ] 粘贴认证测试说明并填入公网演示地址。
