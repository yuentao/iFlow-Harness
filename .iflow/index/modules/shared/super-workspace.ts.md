## Responsibility
解析超流体派发可用工作目录：workspaceFolder 优先，其次 `iflow.superAgent.defaultWorkspace`，最后内置默认目录。

## Coupled files
`src/panel/settings-write-service.ts`

## Contract
导出 `SuperWorkspaceOrigin`、`SuperWorkspaceFallback`、`SuperWorkspaceFailure`、`SuperWorkspaceResolution`、`SuperWorkspaceEnsureOutcome`、`SuperWorkspaceEnsure`、`SuperWorkspaceCandidate`、`SuperWorkspacePlan`、`isAbsoluteWorkspacePath`、`planSuperWorkspaceRoot`、`resolveSuperWorkspaceRoot`。

## Invariants
不硬编码用户名，不引 Node 内建；家目录由宿主传入。相对路径或非目录配置非阻断回退内置目录并附警告。探测与创建全部走注入的异步 `SuperWorkspaceEnsure`，宿主绝不同步探测。