# test/qq-access.test.ts

## Responsibility
测试 `shared/qq-access` 的 openid 脱敏、白名单条目归一化与序列化。

## Coupled files
`shared/qq-access.ts`

## Contract
导入 `maskQqOpenId`、`normalizeQqAllowEntry`、`normalizeQqAllowEntries`、`serializeQqAllowEntries`、`isValidQqId`。

## Invariants
脱敏星号恒为 8 个，不随原文长度变化。长度不超过 8 的异常值整体覆盖。空值安全返回空串。非法结构返回 `null`。
