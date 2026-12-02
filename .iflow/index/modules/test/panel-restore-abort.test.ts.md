## Responsibility
回归锁定恢复进行中点「新会话」的打断与排队意图行为，以及正常恢复路径不回归。

## Coupled files
- `src/panel/panel.ts`
- `shared/messages.ts`
- `shared/panel-constants.ts`
- `test/vscode-stub.ts`

## Contract
构造 FakeClient 与 ChatPanel 内部句柄，断言 restoreSession、startNewSession、handleWebviewMessage 的调用序列与状态。

## Invariants
恢复可打断点前放弃恢复时不 sessionStarted、不写转录、不 restoreSuperSessions；来不及打断时意图排队并且只发一次 `session/new`。
