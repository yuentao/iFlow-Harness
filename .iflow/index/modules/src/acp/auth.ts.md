## Responsibility
OpenAI Compatible 凭据类型与 SecretStorage 缓存；持久化权威在 Kernel settings，SecretStorage 仅存运行时缓存与遗留 profile。

## Coupled files
`shared/messages.ts`
`shared/url.ts`
`src/acp/api-profiles.ts`

## Contract
`validateCredentials` 用 `normalizeBaseUrl` 归一 baseUrl 后调用 `validateAuthForm`。导出 `maskKey`、`ProfileMap`。

## Invariants
API key 以明文存于 `apiProfiles`。`loadProfiles`/`saveProfiles` 仅服务一次性迁移。
