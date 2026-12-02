## Responsibility
Extension Host 侧 QQ 待审核用户的持久化存储，负责过期清理、容量上限裁剪与预览截断。

## Coupled files
向 `src/qq/panel-host.ts` 导出 `QqPendingUserInput` 类型；自身仅依赖 Node 内置模块。

## Contract
导出 `QqPendingUserStore`、`truncateQqPreview`、`QqPendingUser` 及 `QQ_PENDING_*` 配额常量。

## Invariants
最多保留 `QQ_PENDING_MAX_USERS`（50）名待审用户，TTL 7 天，写盘通过临时文件原子重命名并串行化。