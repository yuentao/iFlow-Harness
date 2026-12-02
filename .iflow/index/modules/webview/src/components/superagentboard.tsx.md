## Responsibility
Super Agent board with sessions, waves and diagnostics views, per-session timeline, QQ task tags and integration state.

## Coupled files
`shared/messages` Super types (`SuperSessionUi`, `SuperStatus`, `SuperTimelineNode`); `webview/src/store` (`state.qqTasks`).

## Contract
Exports `SuperAgentBoard`, `shortBranch`, `shortSuperSessionDescription`. Board views: `sessions`, `waves`, `diagnostics`.

## Invariants
Timeline geometry measured via icon `getBoundingClientRect`. Super branch labels drop the `iflow/super/` prefix.