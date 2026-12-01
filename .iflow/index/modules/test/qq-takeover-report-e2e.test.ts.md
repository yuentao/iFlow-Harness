## Responsibility
回归测试：远程接续进行中开启时，QQ 应收到完整汇报正文而非短提醒。
## Coupled files
src/panel/panel.js
test/vscode-stub.js
## Contract
构造 ChatPanel 假 vscode 上下文，调用 sendPrompt，断言 notifyBoundUser 收到含完整结果的消息。
## Invariants
awaitedHere=true 时正文补投不能被跳过；短文案兜底不得覆盖完整正文。