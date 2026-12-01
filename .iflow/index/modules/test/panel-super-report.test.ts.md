## Responsibility
回归测试 Super Agent 汇报投递可靠性与缓冲按 attempt 键控。
## Coupled files
src/panel/panel.js、shared/super-agent.js、test/vscode-stub.js。
## Contract
覆盖同 id 不同 attempt 保留、过期迟到汇报忽略、drainSettled 非破坏性与 confirm 后重投去重。
## Invariants
使用 ChatPanel 与 SuperReportBuffer；投递确认前条目留在缓冲，忙或失败时下一拍重投且不重复排队。