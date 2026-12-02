## Responsibility
新建会话前 Super Agent 残留清空的二次确认框。

## Coupled files
依赖 `../store` 的 useChat 与 `./ui` 的 ConfirmDialog。

## Contract
导出 `SuperResidueConfirmDialog`；读取 superResidueConfirm，调用 respondSuperResidueConfirm。

## Invariants
宿主下发的 title/message/按钮文案原样渲染，不新增 i18n key；回答前同步清空展示态，保证同一请求只回答一次。