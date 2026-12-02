## Responsibility
定点回归：断言业务组件改用 UI kit 的 `Button`，不再手搓原生 `<button>`。

## Coupled files
- `webview/src/components/DiffView.tsx`
- `webview/src/App.tsx`
- `webview/src/components/Composer.tsx`
- `webview/src/components/MemoryCard.tsx`

## Contract
读取源码文本，用 `between` 在两锚点间切片后匹配 `/<button\b/` 与 `<Button\s`，并断言 `variant`、`size`、`disabled`、`title`、`aria-expanded` 属性。

## Invariants
锚点缺失时明确失败；替换控件不改语义，原 `t("复制")`、`t("详情")` 文案仍在。