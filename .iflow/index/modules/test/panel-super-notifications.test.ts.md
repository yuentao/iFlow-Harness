## Responsibility
覆盖完成提示在 Super Agent 下的分档：子会话终态迁移提示 childDone/child；主会话汇报回合提示 superReport/done；hidden 动作回执静音。

## Coupled files
ChatPanel、PanelServices、OsNotifyDecision、SuperSessionUi、vscode-stub。

## Contract
每个子会话从非终态到终态提示一次；首次终态/awaiting_input/重复 sync 不提示；cancelled 不提示。

## Invariants
非 hidden 用户回合保持 iFlow 已完成本轮回复+done；动作回执/补投 hidden 回合静音；通知事件与音色可区分。