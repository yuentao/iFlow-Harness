## Responsibility
验证恢复进行中顶栏“新会话”按钮可用，并检查其 tooltip 说明。

## Coupled files
`webview/src/App`、`webview/src/store`、`webview/src/i18n`、`shared/messages`、`test/helpers/store-mock`。

## Contract
在 jsdom 中 mock store 与 i18n，渲染 `App` 后查找并操作新会话按钮。

## Invariants
replaying 时按钮可点；生成中、创建中、切换中、等待子会话汇报时仍禁用。