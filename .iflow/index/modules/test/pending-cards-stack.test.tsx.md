## Responsibility
覆盖 `PendingCards` 堆叠：审批与提问同时到达时的层级顺序、遮罩、计数气泡与展开形态。

## Coupled files
`webview/src/components/PendingCards`、`shared/messages`、`test/helpers/store-mock`。

## Contract
jsdom 环境用 `createRoot` 渲染，按 `data-pending-slot`、`data-pending-overlay` 选择器读 DOM 与 `style.order`。

## Invariants
store 与 i18n 被 mock；断言落在文件级 `send`；`{i}` 占位符被替换。