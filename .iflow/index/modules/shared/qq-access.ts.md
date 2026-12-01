## Responsibility
QQ 访问控制纯逻辑：openid 脱敏、白名单条目归一化与序列化、ID 校验。
## Coupled files
`src/qq/settings-host.ts` 写回联合数组；`src/qq/service.ts` 引用审批超时常量。
## Contract
导出 ID 长度常量、`isValidQqId`、`maskQqOpenId`、白名单归一/序列化函数与 `QQ_APPROVAL_TIMEOUT_MINUTES`。
## Invariants
脱敏串只在 UI 使用；宿主匹配用完整 openid；`isValidQqId` 拒绝含 `*` 或空白的值且不 trim。