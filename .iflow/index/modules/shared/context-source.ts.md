## Responsibility
上下文源的纯文本截断、目录列表、诊断/终端/Git 报告格式化及 HTML 文本提取模块。

## Coupled files
无已验证同仓路径（仅导入 ./messages.js 的 ContextRefUi）。

## Contract
导出 CONTEXT_CHAR_LIMITS、formatContextSection、buildFolderListing、buildGitReport 等 17 项。

## Invariants
未知 kind 默认截断上限 32000 字符；buildFolderListing 目录优先且上限 200 项（FOLDER_LISTING_MAX）。