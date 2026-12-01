## Responsibility
验证子会话 shell 与文件写入护栏：命令分类、受保护路径、只读与合并上下文。

## Coupled files
导入 `vitest` 与子会话护栏分类函数；覆盖 `classifyChildShellCommand`、`classifyChildToolCall`、`classifyChildFileWrite`。

## Contract
覆盖允许/拒绝案例、内联脚本、工作树、仓库根、受保护文件与 git 只读操作。

## Invariants
受保护路径与危险命令被拒绝；只读搜索与合并场景按上下文放行。