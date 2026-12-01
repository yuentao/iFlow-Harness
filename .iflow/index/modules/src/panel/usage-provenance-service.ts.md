## Responsibility
解析上下文窗口与成本的权威来源，缓存用量覆盖并记录 AI 补充元数据戳。

## Coupled files
未从摘录确认精确耦合路径。

## Contract
导出 UsageOverridesCache、AiMetadataStampEntry、UsageProvenanceServiceDeps、UsageProvenanceService。

## Invariants
模块不导入 panel.ts；面板值经回调在调用时读取；AI 戳仅驻内存。