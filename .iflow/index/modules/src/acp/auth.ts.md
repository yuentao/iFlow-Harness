## Responsibility
OpenAI Compatible 凭据类型、SecretStorage 运行时缓存、旧具名 profile 与表单校验。

## Coupled files
`../../shared/messages.js`（`validateAuthForm`）、`../../shared/url.js`（`normalizeBaseUrl`）；持久化权威在 `src/acp/api-profiles.ts`。

## Contract
导出 `AUTH_SECRET_KEY`、`PROFILES_SECRET_KEY`、`ACTIVE_PROFILE_KEY`、`loadCredentials`、`saveCredentials`、`clearCredentials`、`loadProfiles`、`saveProfiles`、`maskKey`、`validateCredentials`。

## Invariants
SecretStorage 只作运行时缓存与旧 profile。记录权威是 Core 设置文件的 `apiProfiles`，其中 API key 为明文。
