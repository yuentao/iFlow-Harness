## Responsibility
Webview 共享 UI 原语集合：按钮、输入、弹窗、下拉、设置行与提示组件。

## Coupled files
outline 中 import 列表被截断，具体依赖无法确认。

## Contract
导出 `ModalShell`、`Button`、`IconButton`、`Select`、`Switch`、`ConfirmDialog`、`ImageLightbox`、`fuzzyScore`、`useCountdown` 与 `BTN_*` 等类名常量。

## Invariants
类名常量集中导出；组件通过 props 接收 className 追加。
