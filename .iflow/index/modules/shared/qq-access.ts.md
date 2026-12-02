## Responsibility
QQ 访问控制名单纯逻辑：openid 脱敏、白名单条目归一/序列化、id 合法性校验、审批超时常量。

## Coupled files
`shared/qq-access.ts`
`src/qq/settings-host.ts`
`src/qq/service.ts`

## Contract
导出 `QQ_ID_MIN_LENGTH`/`QQ_ID_MAX_LENGTH`/`QQ_APPROVAL_TIMEOUT_MINUTES`、`isValidQqId`、`maskQqOpenId`、`normalizeQqAllowEntry`/`normalizeQqAllowEntries`、`serializeQqAllowEntries`。

## Invariants
`maskQqOpenId` 输出必含 `*`，仅限 UI 层使用；`isValidQqId` 不做 trim 且拒绝含 `*` 的脱敏串。