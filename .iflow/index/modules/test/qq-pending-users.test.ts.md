## Responsibility
- 回归：QQ 待审核用户存储；覆盖累加、预览截断、队列上限、TTL 清退、approve/reject 持久化。
## Coupled files
## Contract
- 验证 QqPendingUserStore、QQ_PENDING_MAX_REJECTED、QQ_PENDING_MAX_USERS、QQ_PENDING_PREVIEW_CHARS、QQ_PENDING_TTL_MS、truncateQqPreview。
## Invariants