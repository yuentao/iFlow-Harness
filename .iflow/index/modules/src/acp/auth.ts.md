## Responsibility
OpenAI Compatible 凭据校验与 SecretStorage 运行时缓存。
## Coupled files
shared/messages.ts, shared/url.ts
## Contract
导出 OpenAiCompatCredentials、SecretStore、AUTH_SECRET_KEY、ProfileMap、maskKey、validateCredentials 与凭据读写函数。
## Invariants
持久化权威在 Core 用户设置的 apiProfiles；SecretStorage 仅缓存与迁移。