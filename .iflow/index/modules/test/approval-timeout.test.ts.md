## Responsibility
ChatPanel 审批与用户问题超时测试。

## Coupled files
摘要未确认可引用的其它仓库相对耦合路径。

## Contract
覆盖 `requestPermissionFromUser`、`userQuestionsFromAgent` 与超时常量。

## Invariants
审批超时 5 分钟；拒绝后空闲 120 秒；使用 fake timers。