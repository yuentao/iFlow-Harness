## Responsibility
Super 会话 UI/状态模型，含并发上限、重试、事件、诊断与集成状态。

## Coupled files
未从摘录确认其他文件。

## Contract
导出 `SuperSessionUi`、`applySuperEvent`、`retrySuperSession`、`applySuperFailure` 等。

## Invariants
并发默认 5、范围 1–20；尝试默认 2、范围 1–5；worktree 默认 10、上限 100。