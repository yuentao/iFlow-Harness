## Responsibility
新建会话前 Super Agent 残留清空的二次确认框。

## Coupled files
`webview/src/components/ui` 提供 `ConfirmDialog`。

## Contract
导出 `SuperResidueConfirmDialog`；从 `useChat` 读取 `superResidueConfirm`，回答走 `respondSuperResidueConfirm`。

## Invariants
宿主下发 title/message/按钮文案原样渲染；同一请求只回答一次。