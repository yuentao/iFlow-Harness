# test/context-source.test.ts

## Responsibility
context-source 组装纪律测试：截断、围栏、卡片顺序、文件夹清单、诊断/git 报告、HTML 文本与 meta 回退、编码解码、URL 判定。

## Coupled files
`shared/context-source.ts`、`shared/messages.ts`

## Contract
断言 `truncateChars`、`formatContextSection`（围栏远长于内层反引号）、`assembleContextSections`（顺序、跳过空、不以前缀 `/` 开头）；`FOLDER_LISTING_MAX` 上限；`decodeResponseText` 处理 GBK/UTF-8。

## Invariants
提示前缀绝不以 `/` 开头（CLI slash 命令门控）。
