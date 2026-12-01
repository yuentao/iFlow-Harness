## Responsibility
M0 联调脚本：通过 ACP 驱动真实 iFlow CLI，走 initialize、可选 authenticate、newSession、prompt 并打印流式更新。

## Coupled files
test/fixtures（--record 写出 acp-wire-*.ndjson）；凭据可由 --credentials 指定的 JSON 文件提供。

## Contract
支持 --record、--probe、--prompt、--credentials；凭据优先级为 --credentials 文件高于 IFLOW_HARNESS_* 环境变量；仅支持 openai-compatible。

## Invariants
不允许工具调用，权限请求一律拒绝，不修改工作区；错误与线路日志用 redactSecrets 脱敏 apiKey。