## Responsibility
模态框宽度分层（400/560/680px）的 CSS 契约测试。

## Coupled files
`webview/src/styles.css`, `webview/src/components/ui.tsx`, `webview/src/components/SettingsModal.tsx`

## Contract
读取 `styles.css` 与 `ui.tsx` 源码断言 `--modal-w*` 变量与 `.auth-modal` 规则；渲染 `ModalShell` 与 `ConfirmDialog` 观察类名。

## Invariants
宽档清单 `WIDE_DIALOGS` 含四个对话框；窄档为 `MemoryQuickAdd.tsx` 与 `ProfileSwitchCard.tsx`。jsdom 环境且补 `scrollIntoView`/`ResizeObserver` 桩。
