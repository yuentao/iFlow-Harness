## Responsibility
覆盖 QQ 远程任务融入 Super Agent 子会话看板：关联函数与渠道/发起人 tag 渲染。

## Coupled files
`shared/qq-task.ts`、`shared/messages.ts`、`shared/super-agent.ts`、`webview/src/components/SuperAgentBoard.tsx`、`webview/src/store.ts`、`webview/src/i18n.ts`。

## Contract
`findQqTaskForSuperSession` 按标题与分支两条路径匹配，主会话渠道被排除。远程子会话在 title 后渲染渠道与发起人 tag。

## Invariants
普通子会话不渲染 QQ tag。独立看板入口已从 `webview/src/App.tsx` 移除，由静态源码断言守护。