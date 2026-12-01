## Responsibility
校验 ModalShell 与 ConfirmDialog 的宽度层级及 CSS 变量契约。
## Coupled files
webview/src/components/ui.tsx; webview/src/styles.css; webview/src/components/SettingsModal.tsx
## Contract
覆盖 --modal-w 400px、--modal-w-wide 560px、--modal-w-settings 680px 与视口 clamp。
## Invariants
jsdom 挂载 ModalShell/ConfirmDialog；断言宽屏对话框升级到 settings 层。