## Responsibility
状态栏展示逻辑：`vscode.StatusBarItem` 生命周期与文本、工具提示的唯一来源。

## Coupled files
`shared/messages.ts`、`src/panel/panel.ts`

## Contract
导出 `StatusPresenter`，提供 `statusBar`、`show()`、`update(state)`；`ChatPanel.updateStatusBar` 为薄委托。

## Invariants
不导入 `panel.ts`；仅依赖传入的 `SessionState`；用户可见文案经 `vscode.l10n.t`；渲染结果相同则跳过写入。