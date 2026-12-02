# test/qq-takeover-collapse.test.tsx

## Responsibility
接管态 Composer 收缩测试。remoteTakeover=true 时底部输入区收缩为仅剩「关闭接续」按钮。

## Coupled files
`webview/src/components/Composer.tsx`, `webview/src/store.ts`, `webview/src/components/ui.tsx`, `shared/messages.ts`

## Contract
mock webview/src/store 的 useChat。mock i18n 的 t。mock ui 的 Dropdown。

## Invariants
收缩依赖 CSS 过渡（max-height / opacity），不卸载 DOM。审批/提问卡冻结由 qq-takeover-webview.test.tsx 覆盖。
