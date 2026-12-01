## Responsibility
QQ 访问控制名单纯逻辑：openid/群号校验、脱敏、存储格式归一。
## Coupled files
`src/qq/settings-host.ts` 写路径；`src/qq/service.ts` 引用审批超时常量。
## Contract
导出 `isValidQqId`、`maskQqOpenId`、`normalizeQqAllowEntries`、`serializeQqAllowEntries`、审批超时常量。
## Invariants
脱敏串只用于 UI，不可写回配置；`isValidQqId` 不 trim 且拒绝含 `*` 的值。