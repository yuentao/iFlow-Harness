## Responsibility
锁定 Composer 底部操作行：底部控件任何祖先不得声明垂直裁剪 overflow，折叠区仅保留水平裁剪。

## Coupled files
`webview/src/components/Composer.tsx`、`webview/src/components/ui.tsx`、`shared/messages.ts`、`test/helpers/store-mock.ts`

## Contract
jsdom 环境；mock ../webview/src/store、../webview/src/i18n 与 ../webview/src/components/ui，用 class 形状断言 hover 不被裁切。

## Invariants
overflow-x: hidden 不等价；Chromium 会强制垂直轴为 auto 重新引入裁剪。