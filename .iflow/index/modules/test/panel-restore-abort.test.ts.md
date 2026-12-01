## Responsibility
回归测试：恢复历史会话期间点「新会话」时放弃恢复或排队新会话意图。
## Coupled files
src/panel/panel.js, test/vscode-stub.js, shared/messages.js, shared/panel-constants.js
## Contract
覆盖 restoreSession、startNewSession、handleWebviewMessage；断言不写转录、不 sessionStarted、只发一次 session/new。
## Invariants
恢复可中断点被放弃；不可中断时排队并在 settle 后新建；正常恢复不回归。