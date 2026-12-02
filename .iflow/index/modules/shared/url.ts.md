## Responsibility
共享 base-URL 归一化纯字符串助手，供 host URL 构建器与 provider preset 匹配器复用。

## Coupled files
`src/acp/auth.ts`

## Contract
导出 `normalizeBaseUrl`、`ensureHttpScheme`、`withPathSuffix`。`ensureHttpScheme` 仅对无 scheme 输入补 https。

## Invariants
无 Node / VSCode 导入。preset 匹配不调用 `ensureHttpScheme`。`withPathSuffix` 幂等。
