## Responsibility
覆盖子会话汇报归属、当前主会话统计与用户回合优先投递。
## Coupled files
## Contract
断言汇报不跨会话串台；等待提示与 pendingCount 只统计当前主会话；汇报回合排在用户回合后；扫描缓冲有界且不切半截载荷。
## Invariants
`MAX_SUPER_SCAN_BUFFER_CHARS` 限制缓冲；未收口委派块不得被裁剪。