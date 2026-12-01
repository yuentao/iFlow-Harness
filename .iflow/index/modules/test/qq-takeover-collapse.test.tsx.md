## Responsibility
验证 remoteTakeover=true 时底部 Composer 以 CSS 过渡收缩为仅剩「关闭接续」按钮。

## Coupled files
webview/src/components/Composer
webview/src/store
webview/src/i18n
webview/src/components/ui
shared/messages.ts

## Contract
收缩靠 max-height 与 opacity 过渡，不卸载 DOM。解冻出口为「关闭接续」按钮。

## Invariants
收缩后建议栏与发送按钮不可见（.max-w-0.opacity-0）。useChat 由 vi.mock 注入 state 与 remoteTakeover。