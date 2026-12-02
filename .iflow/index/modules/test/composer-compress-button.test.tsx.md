## Responsibility
锁定底部「压缩上下文」按钮：单次点击只发一条 compressNow，禁用态覆盖未就绪、生成中、停止中、压缩中与无内容。

## Coupled files
`webview/src/components/Composer.tsx`、`webview/src/components/ui.tsx`、`shared/messages.ts`、`test/helpers/store-mock.ts`

## Contract
jsdom 环境；mock ../webview/src/store、../webview/src/i18n 与 ../webview/src/components/ui；断言 aria-label 查按钮与发送消息列表。

## Invariants
真守卫在宿主 compressNowFromComposer 与 runCompressTurn；本文件只锁 UI 契约。