## Responsibility
验证 context-source 组装：截断、围栏、卡片顺序、文件夹列表、诊断/Git 报告、HTML 提取与解码。

## Coupled files
shared/context-source.js、shared/messages.js。

## Contract
直接调用导出函数；断言 CONTEXT_CHAR_LIMITS、FOLDER_LISTING_MAX 等边界。

## Invariants
组合前缀不以 / 开头；空卡片跳过；围栏长于正文反引号串。