## Responsibility
处理 OpenAI Compatible 凭据、SecretStorage 缓存与校验。
## Coupled files
`shared/messages.ts`、`shared/url.ts`
## Contract
导出凭据/配置读写函数、`maskKey`、`validateCredentials` 与 SecretStorage key 常量。
## Invariants
SecretStorage 仅作运行时缓存；设置文件中的 `apiProfiles` 为持久化权威。