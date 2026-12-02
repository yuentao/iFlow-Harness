## Responsibility
纯决策逻辑：为超流体派发解析可用工作目录（workspaceFolder、设置值、内置目录）。

## Coupled files
无 import 边；存在性与创建走注入的异步 `SuperWorkspaceEnsure`。

## Contract
导出 `isAbsoluteWorkspacePath`、`planSuperWorkspaceRoot`、`resolveSuperWorkspaceRoot` 及 `SuperWorkspace*` 系列类型。

## Invariants
空或纯空白设置跳过并用内置目录。非绝对路径、普通文件、不可用目录均非阻断回退加警告。仅 mkdir/stat 真失败才拒绝并原样带回错误。不硬编码用户名，不引 Node 内建。
