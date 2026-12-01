## Responsibility
验证统一 init 卡片出现在消息流 init 轮附近并接替隐藏气泡。

## Coupled files
webview/src/components/MessageList、shared/messages、test/helpers/store-mock.ts。

## Contract
使用 createStoreMock；断言卡片位置、普通模式隐藏 /init 气泡、focusMode 保留气泡。

## Invariants
锚点行无气泡且无卡片时不留空 .cv-block；普通模式不渲染 /init 气泡；focusMode 不整屏空白。