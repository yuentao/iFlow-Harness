## Responsibility
定义设置面板分区标题覆盖的类型契约，避免子分区反向导入设置外壳。

## Coupled files
无本地 import；由设置外壳与各分区组件共同引用。

## Contract
导出 `SectionHeader`（`back`、`title`）与 `SectionHeaderSetter`；setter 接受 `{ back, title }` 或 `null`。

## Invariants
子分区不得导入父外壳；清除覆盖只用 `null`。
