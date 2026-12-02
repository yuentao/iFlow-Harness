## Responsibility
回归测试：任务进行中开启远程接续时，完整汇报正文必须补投到 QQ 绑定用户。构造 `ChatPanel` 与本地汇报轮。
## Coupled files
`../src/panel/panel.js`、`./vscode-stub.js`；依赖 vitest 与 node 内置模块。
## Contract
覆盖 `ChatPanel.sendPrompt`、`notifyBoundUser`、`forwardTakeoverReport` 协作；未修复代码预期 FAIL。
## Invariants
当 `awaitedHere=true` 且 `qqTakeoverActive` 为真，`notifyBoundUser` 必须收到含完整正文与「（完整结果请在面板查看）」的消息。