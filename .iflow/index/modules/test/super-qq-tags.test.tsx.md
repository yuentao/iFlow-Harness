## Responsibility
覆盖 QQ 远程任务与 Super Agent 看板的关联及渠道/发起人标签渲染。
## Coupled files
- `webview/src/App.tsx`
## Contract
断言 `findQqTaskForSuperSession` 按标题/分支匹配且排除主渠道；远程子会话渲染渠道、发起人 tag；App 不再有独立看板入口。
## Invariants
普通子会话不渲染 tag；远程任务关联不能命中主会话渠道。