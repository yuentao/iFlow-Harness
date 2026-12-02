# shared/context-source.ts

## Responsibility
上下文引用（`@` 文件、选中文本、文件夹、诊断、终端、Git、网页）的格式化与截断辅助。

## Coupled files

## Contract
- `CONTEXT_CHAR_LIMITS`: 每种 kind 的字符上限；`truncateChars(text, max)` 截断。
- `formatContextSection` / `assembleContextSections`: 生成带围栏的上下文段落。
- `buildFolderListing` / `formatDiagnosticsReport` / `buildTerminalReport` / `buildGitReport` / `extractHtmlText` / `isHttpUrl` / `decodeResponseText`。

## Invariants
