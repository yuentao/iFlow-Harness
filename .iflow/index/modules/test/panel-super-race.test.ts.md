## Responsibility
覆盖 Super Agent 队列竞态回归 SA-A：动作回执、参数纠错、合并 drain、dispose、心跳 tick 的竞态。

## Coupled files
ChatPanel、PanelServices、SuperSessionUi、vscode-stub、SessionState。

## Contract
drain 在 await 后不复用过期 index；dispose 清队列并复位车道标志；心跳 tick 抛错仍执行 auto-stop。

## Invariants
参数纠错 drain 与其它 drain 共用 mainLane；合并派发失败登记一次性唤醒；失败 id 排到队尾。