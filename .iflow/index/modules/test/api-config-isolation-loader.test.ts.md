## Responsibility
API 配置隔离 loader 的行为测试。

## Coupled files
摘要未确认可引用的其它仓库相对耦合路径。

## Contract
覆盖 `loader.intercept`、`STRIP_KEYS` 与设置持久化。

## Invariants
设置 USERPROFILE/HOME 到临时 home；IFLOW_HARNESS=1；恢复环境并清理临时目录。