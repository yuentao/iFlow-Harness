## Responsibility
验证 shared/context-source 的上下文拼装、截断、文件夹列表与 HTML 解码。

## Coupled files

## Contract
调用 truncateChars、formatContextSection、assembleContextSections、buildFolderListing、extractHtmlText 等。

## Invariants
提示前缀不以 / 开头；卡片顺序保持；代码围栏长于内容反引号；空卡片跳过。