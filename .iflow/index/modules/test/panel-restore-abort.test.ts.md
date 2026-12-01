## Responsibility
回归测试恢复期间点击“新会话”的放弃与排队行为，覆盖恢复可打断与不可打断两条路径。
## Coupled files
使用 `src/panel/panel.ts` 的 ChatPanel，并依赖 `shared/panel-constants.js` 的 RESTORE_SETTLE_TIMEOUT_MS。
## Contract
断言可打断时恢复被放弃且状态复位；不可打断时记录排队意图，settle 后自动新建且只发一次 `session/new`。
## Invariants
正常恢复路径不回归；不写转录、不 applyLiveModels、不 restoreSuperSessions、不弹“已恢复会话”。