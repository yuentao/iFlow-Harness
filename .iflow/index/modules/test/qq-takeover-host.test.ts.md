## Responsibility
覆盖宿主侧「远程接续」开关：start 继续注入并冻结本地，stop 设断开门并取消在跑注入。

## Coupled files
src/panel/panel.ts
test/vscode-stub.ts

## Contract
injectQqMainTurn、waitForQqMainFree、sendPrompt、notifyOsDecision、postSound、deliverQqMainFinalAnswer 与 qqTakeoverState 回推。

## Invariants
断开门不持久化，仅在 newSession / restore / dispose 清除。只有已断开接管的会话拦截 QQ 注入。汇报被抑制时归档 takeover_report_suppressed。