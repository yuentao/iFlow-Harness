## Responsibility
解析 super-task 文本：切分内联标记与块级结构，并生成预览数据。

## Coupled files
本批次摘录未确认引用方文件。

## Contract
导出 splitSuperTaskInlines、parseSuperTaskText、previewSuperTaskBlocks 与 SuperTaskInline、SuperTaskBlock、SuperTaskPreview 类型。

## Invariants
内联识别 URL、反引号代码、代码路径、函数调用与粗体；块级识别围栏、标题、引用、有序/无序列表与【】分节。
