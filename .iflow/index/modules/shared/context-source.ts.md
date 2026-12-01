## Responsibility
把各类上下文来源（文件、文件夹、诊断、终端、git、网页）格式化为提示段落。

## Coupled files
- shared/messages.ts — ContextRefUi 类型来源。

## Contract
导出 formatContextSection、assembleContextSections、buildFolderListing 与各来源报告构建函数。

## Invariants
正文按 kind 限额截断；围栏长度随正文反引号自适应；文件夹列表上限 200 项。
