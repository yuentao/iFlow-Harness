## Responsibility
M0 harness：通过 ACP 驱动真实 iFlow CLI 完成握手、会话与提示流程。

## Coupled files
dist/src/acp/client.js
dist/src/acp/cli-locator.js
dist/src/panel/wire-log.js
test/fixtures

## Contract
参数 --record、--probe、--prompt、--credentials。凭证来自 JSON 文件或 IFLOW_HARNESS_* 环境变量，provider 默认 openai-compatible。

## Invariants
不允许工具调用，权限请求被拒绝。输出中的密钥经 maskSecret 与 redactSecrets 脱敏。
