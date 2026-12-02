## Responsibility
钉住 `webview/src/components/super-task-text` 的任务书正文解析规则：块类型、行内枚举切分、行内代码标记与折叠预览。

## Coupled files
`webview/src/components/super-task-text`

## Contract
导入 `parseSuperTaskText`、`splitSuperTaskInlines`、`previewSuperTaskBlocks`。断言块 kind、文本拼接、code 行内片段与预览截断。

## Invariants
空文本无块。空行分段、行首项目符号与编号项成独立项。同行 `(1)(2)(3)` 切分编号项。URL 不被误标为行内代码。预览按块截断不切半句。
