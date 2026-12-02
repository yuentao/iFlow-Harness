## Responsibility
jsdom 回归：看板「最近活动」取 max(updatedAt, diagnostics.at) 节流刷新；残留分支清单走 requestSuperResidueList ↔ superResidueList 协议；多选批量合并/丢弃经 ConfirmDialog 发 superResidueHandle。

## Coupled files
`webview/src/components/SuperAgentBoard.tsx`
`shared/super-board.ts`
`shared/messages.ts`

## Contract
渲染 SuperAgentBoard 于 jsdom，mock store/i18n；断言面板、清单、确认框与发出的消息载荷。

## Invariants
残留分支不得从 superSessions 本地聚合；批量与单条动作均携带 sessionIds 与一次性 confirmToken；无 console error、无越界固定宽度行。