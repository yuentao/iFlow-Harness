## Responsibility
管理 `SecretStore` 中的运行时凭据缓存、旧版配置读取、密钥脱敏与凭据校验。

## Coupled files
`shared/url.ts` (`normalizeBaseUrl`)、`src/acp/api-profiles.ts` (引用 `ProfileMap`)。

## Contract
导出 loadCredentials、saveCredentials、clearCredentials、loadProfiles、saveProfiles、maskKey 与 validateCredentials。

## Invariants
`SecretStore` 仅作运行时缓存与迁移源；`validateCredentials` 仅对 `baseUrl` 做 `normalizeBaseUrl` 去尾斜杠。