## Responsibility
`webview/src/components/super-task-text` 解析器契约测试：块解析、行内标记与预览截断。

## Coupled files
`webview/src/components/super-task-text`；测试经 `vitest` 导入其导出。

## Contract
覆盖 `parseSuperTaskText`、`splitSuperTaskInlines`、`previewSuperTaskBlocks` 的块类型与行内结果。

## Invariants
空文本无块；空行分段；行内 `(1)(2)` 切成编号项；反引号/路径/标识符为代码，URL 不误伤；预览不切半句。