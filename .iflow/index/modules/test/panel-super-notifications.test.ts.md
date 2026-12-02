## Responsibility

宿主侧分档测试：Super Agent 下完成提示的事件、音色与文案粒度。

## Coupled files

`src/panel/panel.ts`
`shared/notifications.ts`
`shared/super-agent.ts`
`shared/messages.ts`
`test/vscode-stub.ts`

## Contract

用 `spyCues` 监听 notify 与 sound。断言每个子会话终态迁移发 `childDone` 与 `child` 音；主会话汇报回合发 `superReport` 与 `done` 音。

## Invariants

动作回执与被改道用户消息补投的 hidden 回合完全静音。非 hidden 用户回合保持「iFlow 已完成本轮回复」与 done 音。`cancelled` 的汇报回合不提示。
