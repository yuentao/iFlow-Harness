## Responsibility
用量来源解析：上下文窗口与成本五档权威链，加 T-9 AI 补充 provenance 标记。

## Coupled files
`src/panel/panel.ts`, `shared/context-window.ts`, `shared/model-metadata.ts`, `shared/session-state.ts`, `src/acp/cli-tokens-limit.ts`

## Contract
导出 `UsageProvenanceService`、`UsageOverridesCache`、`AiMetadataStampEntry`、`UsageProvenanceServiceDeps`；方法 `recordAiMetadataStamp`、`resolveUsageContext`。

## Invariants
禁止 import `panel.ts`；面板值只在调用时通过回调读取；stamp 仅内存，不写设置盘。