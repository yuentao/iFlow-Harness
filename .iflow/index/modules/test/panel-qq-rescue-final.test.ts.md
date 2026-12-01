## Responsibility
QQ 主会话迟到补发的终局回归测试；校验 final 仅由 pendingCount 决定、硬上限降级与投递可观测。
## Coupled files
使用 ChatPanel、PanelServices、QqTaskStore、SuperReport、SuperSessionUi 与 vscode 桩。
## Contract
仅测试文件；Vitest；构造 FakeManager/FakeQqService 与事件文件断言。
## Invariants
rescueDue 只放宽提示词；活跃子会话不写 succeeded/resultDeliveredAt；事件含 task_final_rescue_deferred 与 task_answer_delivered。