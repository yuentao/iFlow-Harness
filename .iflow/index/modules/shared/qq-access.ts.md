# shared/qq-access.ts

## Responsibility
QQ 访问控制名单纯逻辑：提供 openid 校验、脱敏、允许条目归一化与序列化，并定义审批超时常量。

## Coupled files
src/qq/settings-host.ts（读写配置联合数组）；src/qq/service.ts（引用 QQ_APPROVAL_TIMEOUT_MINUTES）。

## Contract
导出 isValidQqId、maskQqOpenId、normalizeQqAllowEntry、normalizeQqAllowEntries、serializeQqAllowEntries 及 QQ_APPROVAL_TIMEOUT_MINUTES。

## Invariants
isValidQqId 不做 trim 且拒绝含 * 的脱敏串；maskQqOpenId 仅用于 UI，运行期与配置存储须保留完整 openid。