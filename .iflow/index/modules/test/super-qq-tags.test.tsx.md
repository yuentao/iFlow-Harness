## Responsibility
覆盖 QQ 远程任务与 Super Agent 子会话关联、看板标签渲染和独立入口移除断言。

## Coupled files
shared/messages, shared/qq-task, shared/super-agent, webview/src/components/SuperAgentBoard, webview/src/App.tsx, webview/src/store, webview/src/i18n

## Contract
纯关联函数覆盖标题/分支路径；组件层远程子会话渲染渠道与发起人 tag。

## Invariants
主会话渠道被排除；普通子会话不渲染 tag；App 不再保留独立看板入口。