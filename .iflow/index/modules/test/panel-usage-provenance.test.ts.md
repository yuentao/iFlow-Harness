## Responsibility
覆盖 ChatPanel 用量上下文解析与 SessionUsageUi.sources 来源标签接线。

## Coupled files
依赖 ChatPanel、UsageContext、refreshSessionUsage、MetadataSource、ModelMetadataEntry 等符号。

## Contract
用 vscode 桩配置与 mock ACP agent 驱动 resolveUsageContext。

## Invariants
来源标签随用量值进入 sources；不破坏 contextUsed/split 标签。