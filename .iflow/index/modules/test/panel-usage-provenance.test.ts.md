## Responsibility
T-8/T-9 接线回归：面板解析的窗口与成本来源标签随数值写入 SessionUsageUi.sources，且不干扰 T-5 的 contextUsed 与 split 标签。

## Coupled files
- src/panel/panel.ts
- src/acp/cli-tokens-limit.ts
- shared/session-state.ts
- shared/messages.ts
- shared/model-metadata.ts
- test/vscode-stub.ts

## Contract
用 vscode 桩配置调用 ChatPanel 内部 resolveUsageContext，再走真实 refreshSessionUsage 归约并断言 sources。

## Invariants
解析只读配置不改写会话状态；来源标签与数值来自同一 UsageContext。
