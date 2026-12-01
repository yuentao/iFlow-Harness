## Responsibility
回归测试远程接续汇报补投；构造本地汇报轮并断言 QQ 收到完整正文。
## Coupled files
src/panel/panel.js、test/vscode-stub.js。
## Contract
使用 ChatPanel 与 PanelServices；mock store 与 notifyBoundUser；检查 notifyBoundUser 调用文本含完整结果提示。
## Invariants
测试位于 test/；依赖 vitest 与 vscode stub；不改生产代码。