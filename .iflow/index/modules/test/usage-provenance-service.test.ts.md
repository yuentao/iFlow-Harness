## Responsibility
`UsageProvenanceService` 的直接单测，不使用 ChatPanel、VSCode 或磁盘。

## Coupled files
- `src/panel/usage-provenance-service.ts`
- `shared/model-metadata.ts`
- `src/acp/cli-tokens-limit.ts`

## Contract
`harness` 提供仅含读回调的 `UsageProvenanceServiceDeps`，并统计 `settingReads`/`kernelReads`/`modelReads` 读取次数。

## Invariants
AI stamp map 在 `recordAiMetadataStamp` 与 `resolveUsageContext` 间共享；设置缓存仅显式失效；deps 无写入面。