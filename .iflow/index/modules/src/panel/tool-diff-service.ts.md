## Responsibility
管理编辑前文件快照、工具差异定位合成、VS Code diff 预览及按 hunk/turn 回退。

## Coupled files
引用 shared/ 与 src/acp/ 下相对导入，完整源文件路径未在树中列出。

## Contract
导出 ToolDiffService 类与 ToolDiffServiceDeps 注入接口。

## Invariants
目录搜索跳过 .git、node_modules、dist、.iflow 等构建与隐藏目录。