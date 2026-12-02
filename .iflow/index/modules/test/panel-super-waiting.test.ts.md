## Responsibility
回归测试主会话等待子会话汇报期间的宿主状态：`superWaiting` 忙碌标记不改 `status`，等待期拒绝新会话且排队汇报不丢。

## Coupled files
- `src/panel/panel.ts`
- `shared/messages.ts`
- `shared/super-agent.ts`
- `test/vscode-stub.ts`

## Contract
构造 `ChatPanel` 与假 `PanelServices`/watchers；断言 `handleWebviewMessage` 的 sendPrompt 回合、`superWaiting` 与提示文案。

## Invariants
等待期不把 `status` 改为 streaming；新会话被拒时排队汇报一条不丢；汇报开跑回合为正常 `streaming`。