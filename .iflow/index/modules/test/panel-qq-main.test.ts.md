## Responsibility
测试 QQ 主回合注入、问题转发、报告捕获与 super 报告提示词。
## Coupled files
ChatPanel、QqTask、SuperSessionUi、SuperReport、buildSuperReportPrompt。
## Contract
覆盖 injectQqMainTurn、userQuestionsFromAgent、captureQqReportTurnText 与报告提示词。
## Invariants
QQ 门控与锚点存储隔离回合；子问题转发不在本地重复。