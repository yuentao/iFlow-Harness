## Responsibility
验证 ChatPanel.dispose 取消在途 connect、拒绝后续调用并释放 AcpClient 与子进程。

## Coupled files
`src/panel/panel.ts`, `src/acp/client.ts`, `src/acp/models-query.ts`, `shared/messages.ts`, `test/rm-temp-dir.ts`, `test/vscode-stub.ts`

## Contract
`DisposedError` 拒绝挂起连接；`mock-acp-agent.mjs` 的 `hang_initialize` 模式用于卡住握手。

## Invariants
dispose 先杀进程再 settle；`setConfigOverrides` 预置 nodePath 加速 spawn。
