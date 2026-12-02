## Responsibility
实测探针：用本地 mock OpenAI 端点抓取请求体 `tools` 数组，验证主会话 `settings.disallowed_tools` 真的门控了 run_shell_command / read_file / write_file / task。

## Coupled files
`src/panel/panel.ts`, `dist/src/acp/client.js`, `dist/src/acp/cli-locator.js`

## Contract
从 `src/panel/panel.ts` 读取 `MAIN_SESSION_DISALLOWED_TOOLS`。覆盖 A: `session/new`+settings，B: 无 settings 对照，C: `session/load`+settings。退出码 0 PASS / 3 INCONCLUSIVE / 1 FAIL / 2 前置缺失。

## Invariants
导入 `node:http`, `node:fs`, `node:fs/promises`, `node:os`, `node:path`, `node:url`。默认 `vendor/iflow-cli`，缺失时退回 `vendor/iflow-fork/bundle/entry.js`。需先 `npx tsc -p tsconfig.json`。
