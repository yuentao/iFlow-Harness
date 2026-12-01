## Responsibility
QQ 授权模型的待审核用户持久层：TTL 清理、容量上限与原子 JSON 写入。

## Coupled files
src/qq/panel-host.ts 消费 QqPendingUserInput。

## Contract
导出 QqPendingUserStore、truncateQqPreview 与 QQ_PENDING_* 常量。

## Invariants
TTL 7 天；最多 50 个用户；拒绝列表上限 100；写文件走 tmp 后 rename。