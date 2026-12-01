## Responsibility
jsdom 回归：看板「最近活动」与「残留分支清单」的请求/回包、多选批量处置与二次确认流程。

## Coupled files
webview/src/components/SuperAgentBoard.tsx；shared/super-board.ts；shared/messages.ts

## Contract
mock store 与 i18n；打开视图发 superResidueList 请求；处置先弹 ConfirmDialog 再发 superResidueHandle（带 sessionIds 与 confirmToken）。

## Invariants
无 console error；无横向溢出；刷新后重发请求；单条动作复用同一通道（单元素 sessionIds）。