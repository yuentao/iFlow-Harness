## Responsibility
多仓库工作区目标根选择器。根数不超过 1 时返回 null。选择写回宿主并仅对新会话生效。

## Coupled files
`webview/src/components/ui.tsx`
`shared/messages.ts`
`webview/src/i18n.ts`

## Contract
`ComposerWorkspaceRootsProps` 含 `workspaceRoots: SessionWorkspaceRootsUi | null` 与 `send`。导出 `ComposerWorkspaceRoots`。点击切换时发送 `setSessionRoots` 消息，携带 `roots` 数组。

## Invariants
至少保留一个根：`active` 且 `selected.length <= 1` 时点击无效。`pendingChange` 为真时显示「新会话生效」提示。根变更不影响已建立会话。