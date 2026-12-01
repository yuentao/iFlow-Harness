## Responsibility
提供纯字符串的 Base URL 规范化、HTTP 协议补全与路径后缀拼接。

## Coupled files
`src/acp/auth.ts` 调用 `normalizeBaseUrl`。

## Contract
导出 `normalizeBaseUrl`、`ensureHttpScheme`、`withPathSuffix`。

## Invariants
不导入 Node 或 VSCode 模块；`ensureHttpScheme` 对无协议地址补 `https://`；`withPathSuffix` 幂等追加后缀。