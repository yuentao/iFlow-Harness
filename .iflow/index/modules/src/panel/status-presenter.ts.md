## Responsibility
状态栏项生命周期与文本、背景、Markdown tooltip 的单一渲染来源。

## Coupled files
通过 panel.ts 进入打包（摘录未给出路径）；状态类型来自 shared/messages.js。

## Contract
导出 StatusPresenter；成员 statusBar、show()、update(state)。

## Invariants
仅在文本/背景/提示变化时写入；文案统一走 vscode.l10n.t；replaying 优先于 compressing 与生成中。