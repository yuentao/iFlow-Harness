## Responsibility
回归测试：shared/super-profile 的端点、模型与 API spec 优先级链与持久化往返。

## Coupled files
- `test/super-profile.test.ts`
- `shared/super-profile.ts`

## Contract
覆盖 resolveSuperEndpoint、resolveSuperModel、resolveSuperApiSpec 的各级指针与兜底；toPersistedSuperSession/fromPersistedSuperSession 往返与旧格式兼容。

## Invariants
