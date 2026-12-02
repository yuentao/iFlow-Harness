# webview/src/components/ProfileSwitchCard.tsx

## Responsibility
配置切换选择对话框：自定义居中模态替代原生 showWarningMessage，供用户选择当前对话在切换后的处理方式。

## Coupled files
- `webview/src/components/ui.tsx`
- `webview/src/store.ts`
- `shared/messages.ts`
- `webview/src/i18n.ts`

## Contract
- 导出 `ProfileSwitchCard({ pending }: { pending: PendingProfileSwitchUi })`。
- 通过 `useChat` 的 `send` 发送 `respondProfileSwitch` 消息，携带 `id` 与 `keepSession`。
- 取消时调用 `useChat.getState().clearPending()`。

## Invariants
