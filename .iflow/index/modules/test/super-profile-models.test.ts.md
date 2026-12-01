## Responsibility
回归超流体链路独立 API 配置与模型：按 Profile baseUrl 实时拉模型、端点不可达空列表不回退、凭据解析与设置写入。
## Coupled files
`src/panel/panel.js`、`shared/messages.js`、`src/acp/auth.js`、`src/acp/models-query.js`、`test/vscode-stub.js`
## Contract
本地假 HTTP server 驱动 ChatPanel；断言 posted 消息、toast、querySuperProfileModelIds、resolveSuperProfileTarget。
## Invariants
端点不可达返回空列表不抛错；不回退内建目录；设置写入失败发 toast。