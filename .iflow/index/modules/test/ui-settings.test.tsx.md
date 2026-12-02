## Responsibility
`SettingsModal` 的 jsdom 集成测试：标签页导航、开关、API 鉴权表单、上下文窗口覆写、多账号行与记忆维护表单。

## Coupled files
- `webview/src/components/SettingsModal.tsx`
- `webview/src/store.ts`

## Contract
`vi.hoisted` 声明 `send`/`updateHostSetting`/`beginPending` 等 mock；通过 `role="tab"`、`role="switch"`、`aria-label` 定位并派发原生事件。

## Invariants
标签页键盘导航需 `scrollIntoView`；覆写增删发送 `setContextWindowOverrides`；外部链接走 `openExternal`；`ResizeObserver` 被替换后恢复。