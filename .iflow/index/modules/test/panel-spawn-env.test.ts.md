## Responsibility
锁定主会话与子会话的 CLI spawn env 及 argv 门控，包括 MCP 服务器整体移除。

## Coupled files
- `src/panel/panel.ts`
- `prompts/index.ts`
- `test/mock-acp-agent.mjs`

## Contract
让 mock-acp-agent.mjs 把 process.env 与 argv 写成 JSON 文件，据此断言宿主实际交给子进程的环境与参数。

## Invariants
IFLOW_SUPER_TOOL=1 只有主会话该拿到；子会话不得继承该键；MCP 服务器在主会话 CLI 进程层面整体移除。
