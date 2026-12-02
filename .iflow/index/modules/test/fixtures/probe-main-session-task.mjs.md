## Responsibility
实测探针：验证主会话经 `settings.disallowed_tools: ["task"]` 后确实拿不到 `task` 工具；默认模式 A/B 对照，`--load` 模式验证 `session/load` 后仍无 task。

## Coupled files
`dist/src/acp/client.js`, `dist/src/acp/cli-locator.js`

## Contract
动态导入 `AcpClient`、`buildAcpCommand`、`resolveVendoredEntry`。会话 A 带 settings，会话 B 不带。`--load` 模式先 `session/new` 落盘再 `session/load`。

## Invariants
导入 `node:fs`, `node:fs/promises`, `node:os`, `node:path`, `node:url`。支持 `--profile` 与 `IFLOW_CLI_ENTRY`。B 若 0 次 task 调用则标为 inconclusive。
