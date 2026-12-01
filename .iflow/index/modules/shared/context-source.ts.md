## Responsibility
组装上下文引用区块、文件夹列表、诊断/终端/git 报告，并解析 HTML/URL 文本。
## Coupled files
`shared/messages.js`（`ContextRefUi`）。
## Contract
导出上下文格式化、文件夹列表、诊断/终端/git 报告及 HTML/URL 解析函数；上限常量 `CONTEXT_CHAR_LIMITS`、`FOLDER_LISTING_MAX`。
## Invariants
按 kind 截断上下文；文件夹列表上限 200；代码围栏长度自适应反引号。