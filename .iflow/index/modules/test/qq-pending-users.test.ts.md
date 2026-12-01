## Responsibility
覆盖 QqPendingUserStore 的待审核用户累加、预览截断、队列上限、拒绝集合、TTL 清退与原子落盘。

## Coupled files

## Contract
覆盖 addOrUpdate/list/record/approve/reject；校验 QQ_PENDING_MAX_USERS、QQ_PENDING_MAX_REJECTED、QQ_PENDING_PREVIEW_CHARS、QQ_PENDING_TTL_MS、truncateQqPreview。

## Invariants
重复消息不刷新淘汰优先级；拒绝的 openid 不再出现；新实例能读回所有变更。