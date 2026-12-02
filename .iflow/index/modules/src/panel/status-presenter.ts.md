# src/panel/status-presenter.ts

## Responsibility
管理右下角 StatusBarItem 生命周期，并将 SessionState 映射为状态栏文本与提示。

## Coupled files
src/extension.ts、esbuild.mjs

## Contract
导出 StatusPresenter 类，提供 statusBar 只读属性及 show、update 方法。

## Invariants
严禁导入 panel.ts；文案内置去重且经 vscode.l10n.t 本地化，replaying 优先于生成文案。