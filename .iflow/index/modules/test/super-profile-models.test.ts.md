## Responsibility
验证超流体链路独立 API 配置与模型协议。覆盖按 Profile 拉模型、端点不可达、设置写回与回退。
## Coupled files
依赖 src/panel/panel.ts、shared/messages.js、src/acp/auth.js、src/acp/models-query.js 与 test/vscode-stub.js。
## Contract
用本地假 HTTP server 拉模型列表。设置写回发 setHostSettings。端点不可达返回空列表。
## Invariants
端点不可达不抛错且不回退内建目录。设置写入失败提示。空 Profile 解析为活动 Profile。