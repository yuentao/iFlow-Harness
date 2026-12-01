## Responsibility
解析超流体派发可用工作目录；无打开文件夹时保证有内置默认目录。

## Coupled files
纯决策逻辑；存在性/创建通过注入的异步 `SuperWorkspaceEnsure` 完成。

## Contract
导出 `isAbsoluteWorkspacePath`、`planSuperWorkspaceRoot`、`resolveSuperWorkspaceRoot` 及相关结果类型。

## Invariants
相对路径/普通文件非阻断回退并告警；仅 mkdir/stat 失败或内置不可用时拒绝；不硬编码用户名。