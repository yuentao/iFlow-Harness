## Responsibility
把上下文引用、诊断、终端、git 与网页内容格式化为提示词片段。

## Coupled files
`shared/messages.ts`

## Contract
导出 `CONTEXT_CHAR_LIMITS`、`truncateChars`、`formatContextSection`、`assembleContextSections`、`buildFolderListing`、`formatDiagnosticsReport`、`buildTerminalReport`、`formatGitStatus`、`buildGitReport`、`extractHtmlText`、`decodeResponseText`。

## Invariants
按 `kind` 截断内容；代码围栏反引号数量随正文自适应；文件夹列表上限 `FOLDER_LISTING_MAX=200`。