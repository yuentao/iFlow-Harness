## Responsibility
jsdom 回归：看板「最近活动」与「残留分支清单」的请求、渲染、多选、确认与刷新。

## Coupled files
依赖 `shared/super-board`、`shared/messages`、`webview/src/components/SuperAgentBoard`；mock store 与 i18n。

## Contract
校验残留清单请求/回包、`superResidueHandle` 的 `sessionIds` 与 `confirmToken`，以及无 console error。

## Invariants
批量与单条合并/丢弃复用同一通道；先确认后发包；面板无横向溢出。