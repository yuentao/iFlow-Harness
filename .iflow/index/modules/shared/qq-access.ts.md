## Responsibility
QQ 访问控制纯逻辑：校验 openid/群号、脱敏、白名单条目归一与序列化。
## Coupled files
`src/qq/settings-host.ts` 负责写配置；`src/qq/service.ts` 引用审批超时常量。
## Contract
导出 `isValidQqId`、`maskQqOpenId`、`normalizeQqAllowEntry/Entries`、`serializeQqAllowEntries` 与长度/超时常量。
## Invariants
脱敏串只在 UI 使用；配置存完整 openid。校验不 trim，字符集 `[A-Za-z0-9_-]{4,64}`。