## Responsibility
覆盖主会话等待子会话汇报期间的宿主侧状态与排队汇报行为。

## Coupled files
依赖 ChatPanel、PanelServices、SuperSessionUi、SuperReport、SessionState 等符号。

## Contract
使用临时 storageDir 与 vscode 桩构造 ChatPanel，并注入假 SuperAgentManager。

## Invariants
等待期置 superWaiting 而不改 status；新会话被拒且排队汇报不丢。