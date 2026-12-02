## Responsibility

宿主侧竞态回归测试（bug 修复批 SA-A）：覆盖五条互不覆盖的 Super Agent 队列竞态。

## Coupled files

`src/panel/panel.ts`
`shared/super-agent.ts`
`shared/messages.ts`
`test/vscode-stub.ts`

## Contract

直接驱动内部方法：`drainSuperActionReceipts`、`drainSuperToolCallCorrections`、合并 drain。断言 await 后不用过期 index 出队。

## Invariants

等待期间会话被删不得删掉别的会话刚投出的回执，也不得重复投递。dispose 必须清两份队列并复位车道标志。心跳 tick 抛错仍需执行 auto-stop。合并派发失败要登记一次性唤醒且失败 id 排到队尾。
