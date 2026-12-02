## Responsibility
Phase 0 探针：验证 CLI 侧 memory 契约（全局/项目 AGENTS.md、`@` 导入展开、legacy memory.md 行为），用临时 IFLOW_HOME 拷贝 settings.json。

## Coupled files
`dist/src/acp/client.js`, `dist/src/acp/cli-locator.js`

## Contract
`pathToFileURL` 导入 `dist` 构建产物。备份真实 `~/.iflow/AGENTS.md` 与 `memory.md`，用标记串断言 systemPrompt。写出 `test/fixtures/probe-memory-context.txt`。不发 prompt。

## Invariants
导入 `node:fs`, `node:fs/promises`, `node:os`, `node:path`, `node:url`。依赖 `IFLOW_HARNESS_CONTEXT_FILE` 报告。需先 `npm run build`。
