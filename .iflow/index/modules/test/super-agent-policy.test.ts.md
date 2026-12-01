## Responsibility
验证 SuperAgent 权限、策略与合并子代理工具约束。

## Coupled files
耦合路径未在输入中完整确认。

## Contract
覆盖 resolveSpawnPolicy、resolvePermissionResponse、toSuperPermissionRequest、superMergeChildPolicy 与 awaitSuperPermissionDecision。

## Invariants
权限回调必须解析 allow_once/allow_always；非法策略不得放行。