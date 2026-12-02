## Responsibility
T-8/T-9 接线回归：面板解析器产出的窗口/成本来源标签须随数值进入 `SessionUsageUi.sources`，且不扰动 T-5 标签。

## Coupled files
- `src/panel/panel.ts`
- `src/acp/cli-tokens-limit.ts`
- `shared/session-state.ts`
- `shared/messages.ts`
- `shared/model-metadata.ts`
- `test/vscode-stub.ts`
- `test/mock-acp-agent.mjs`

## Contract
真实 `ChatPanel` 与 `resolveUsageContext` 配 `refreshSessionUsage` reducer；通过 `setConfigOverrides` 注入配置与模型元数据。

## Invariants
仅 AI 元数据缺失时来源标签可追溯；`invalidateKernelTokensLimitsCache` 在每例前重置缓存。