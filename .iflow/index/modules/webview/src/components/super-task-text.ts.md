## Responsibility
解析 super-task 文本：内联切分、块级解析与预览生成。

## Coupled files
outline 未列出任何 import，本文件无外部依赖。

## Contract
导出 `splitSuperTaskInlines`、`parseSuperTaskText`、`previewSuperTaskBlocks` 及 `SuperTaskInline`、`SuperTaskBlock`、`SuperTaskPreview` 类型。

## Invariants
识别 URL、反引号代码、路径、函数调用与粗体；有序列表仅在编号递增时成立。
