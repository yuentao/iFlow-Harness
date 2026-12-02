## Responsibility
覆盖 QQ 远程任务并入 Super Agent 看板：关联函数、渠道/发起人 tag 渲染、独立看板入口已从 App 移除。

## Coupled files
`webview/src/components/SuperAgentBoard.tsx`、`shared/qq-task.ts`、`shared/messages.ts`、`shared/super-agent.ts`、`webview/src/App.tsx`

## Contract
jsdom 下用 react act 渲染 SuperAgentBoard；store 与 i18n 由 vi.mock 替换；断言关联函数结果、DOM tag 与 App.tsx 源码。

## Invariants
只有远程子会话渲染渠道/发起人 tag；channel 为 main 的主会话被排除；App.tsx 中不得再出现独立看板入口。
