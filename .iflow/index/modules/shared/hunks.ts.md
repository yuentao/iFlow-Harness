## Responsibility
基于行级 LCS 计算结构化文本差异块并支持按 hunk 选择性保留或回退重放。

## Coupled files
引入 DiffHunkUi 类型；供扩展宿主与 webview 共用。

## Contract
导出 HUNK_MAX、DiffOp、diffRows、computeHunks 与 replayHunks。

## Invariants
超 4_000_000 单元格时退化为全删全增；超过 HUNK_MAX(200) 块时返回 null；从 oldText 确定性重放。