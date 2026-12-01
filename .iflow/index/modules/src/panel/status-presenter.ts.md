## Responsibility
状态栏项生命周期与 `SessionState` 的文本、背景和提示渲染。

## Coupled files
无直接文件耦合记录。

## Contract
导出 `StatusPresenter`；暴露 `statusBar`、`show`、`update`。

## Invariants
用户可见字符串经 `vscode.l10n.t`；仅在渲染差异时写入状态栏。