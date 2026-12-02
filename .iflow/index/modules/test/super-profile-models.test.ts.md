## Responsibility
回归测试超流体独立 API 配置的模型查询通道，覆盖本地假 HTTP 端点与设置写入。
## Coupled files
导入 src/panel/panel.js、shared/messages.js、src/acp/auth.js、src/acp/models-query.js、test/vscode-stub.js，使用 node:http 假端点。
## Contract
无导出；调用 querySuperProfileModelIds/resolveSuperProfileTarget，监听 refreshSuperProfileModels 与 hostSettings 消息。
## Invariants
端点不可达返回空列表且不回退内建目录；设置写入失败发 toast；空串解析活动 Profile 并与主链路一致。