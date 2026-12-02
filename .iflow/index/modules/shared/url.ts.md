## Responsibility
纯字符串 Base-URL 归一化，供宿主 URL 构造与 provider 预设匹配共用。

## Coupled files
无 import 边；`normalizeBaseUrl` 被 `src/acp/auth.ts` 使用。

## Contract
导出 `normalizeBaseUrl`（trim 加去尾斜杠）、`ensureHttpScheme`（补 `https://`）、`withPathSuffix`（幂等追加后缀）。

## Invariants
预设匹配折叠大小写且从不补 scheme。`node:http(s)` 调用方补 https。凭据校验只 trim。不引 Node / VSCode。
