## Responsibility
- 回归：QqService 容量与并发；覆盖问题挂槽、幂等键上限、最近出站上限。
## Coupled files
## Contract
- 验证 forwardQuestionToTask、forwardMainTaskQuestion 并发窗口；验证 QQ_IDEMPOTENCY_TTL_MS、QQ_MAX_TRACKED_IDEMPOTENCY_KEYS、QQ_MAX_TRACKED_RECENT_OUTBOUND。
## Invariants