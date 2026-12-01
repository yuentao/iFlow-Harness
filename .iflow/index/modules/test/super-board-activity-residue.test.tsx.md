## Responsibility
jsdom 回归：看板「最近活动」与「残留分支清单」的请求、渲染、多选与批量处置。
## Coupled files
shared/super-board.ts；shared/messages；webview/src/components/SuperAgentBoard
## Contract
打开视图发 superResidueList 请求；合并/丢弃经 ConfirmDialog 后发 superResidueHandle，含 sessionIds 与 confirmToken。
## Invariants
最近活动取 max(updatedAt, diagnostics[].at)；无 console error；无横向溢出；单条动作复用同一通道。