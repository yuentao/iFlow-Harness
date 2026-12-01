## Responsibility
持久化 QQ 待审核用户，处理 TTL、容量上限、预览截断与原子写。

## Coupled files
输入未列出可确认的耦合文件路径。

## Contract
导出 QqPendingUserStore、truncateQqPreview、QQ_PENDING_TTL_MS、QQ_PENDING_MAX_USERS 等常量。

## Invariants
写入用临时文件加 rename 原子替换；最多 50 用户，TTL 7 天，预览 80 字符。