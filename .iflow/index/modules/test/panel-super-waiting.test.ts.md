## Responsibility
验证 ChatPanel 等待子会话汇报期间的状态：superWaiting 忙碌标记、汇报回合翻为 streaming、等待期拒绝新会话且不丢排队汇报。

## Coupled files
- src/panel/panel.ts
- shared/messages.ts
- shared/super-agent.ts
- test/vscode-stub.ts

## Contract
用 vscode 桩与假 SuperAgentManager 驱动 ChatPanel.handleWebviewMessage，断言 status、superWaiting、notice 与 prompt 调用。

## Invariants
等待期不改 status；被拒的「新会话」不丢弃排队汇报。
