## Responsibility
维护 Super 会话 UI 模型与事件归约；覆盖并发、重试、隔离、集成、用量与诊断。

## Coupled files
摘录未显示外部文件依赖。

## Contract
导出 `SuperSessionUi`、`applySuperEvent`、`canRetrySuperSession`、`retrySuperSession`、`applySuperDiagnostic`、`applySuperFailure`。

## Invariants
并发默认 5，范围 1-20；尝试默认 2，范围 1-5；worktree 默认 10，上限 100；待办最多 20 条、每条 200 字符；诊断最多 200 事件。