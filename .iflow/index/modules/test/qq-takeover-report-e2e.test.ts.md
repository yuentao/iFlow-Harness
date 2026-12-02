## Responsibility
端到端回归：本地汇报轮中 QQ 应收到完整汇报正文而非仅短文案。

## Coupled files
`test/vscode-stub.js`
`src/panel/panel.ts`

## Contract
以 `ChatPanel` 与 `PanelServices` 构造面板，注入存储与 watchers。断言 `notifyBoundUser` 收到含完整正文的消息。

## Invariants
构造 session 已登记 QQ awaiter 的本地汇报轮。未修复代码上该测试必须失败。
