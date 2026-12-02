## Responsibility
测试 QQ 待审核用户存储：累加次数、预览截断、队列上限、approve/reject、TTL 清退与原子落盘。

## Coupled files
`src/qq/pending-users.ts`

## Contract
导出无；引用 `QqPendingUserStore`、`QQ_PENDING_MAX_REJECTED`、`QQ_PENDING_MAX_USERS`、`QQ_PENDING_PREVIEW_CHARS`、`QQ_PENDING_TTL_MS`、`truncateQqPreview`。

## Invariants
队列满按 `firstSeenAt` 保留最早记录。reject 持久化拒绝集合。所有变更原子落盘可读回。文件级超时放宽至 30000ms。
