# webview/src/components/SettingsModal.tsx

## Responsibility
设置模态：按分组标签页渲染 API、聊天、外观、MCP、记忆、资源、Super Agent、QQ 与运行时配置。

## Coupled files
- `webview/src/store.ts`
- `shared/messages.ts`

## Contract
- 导出 `SettingsModal({ ... })` 与 `SettingsTab`。
- `SettingsTab` 取 `api`、`chat`、`appearance`、`mcp`、`memory`、`assets`、`super`、`qq`、`runtime`。
- 通过 `useChat` 读写宿主设置与会话状态。

## Invariants
