## Responsibility
覆盖宿主侧“远程接续”开关：start/stop 语义、注入门、toast、取消注入与汇报。
## Coupled files
src/panel/panel.js；test/vscode-stub.js。
## Contract
构造 ChatPanel 与 PanelServices，调用 injectQqMainTurn、sendPrompt、cancelAllQqMainInjections 等并断言状态。
## Invariants
只有已断开远程接管的会话拦截 QQ 注入；断开门不持久化；start 不取消在跑注入；stop 取消并撤 toast。