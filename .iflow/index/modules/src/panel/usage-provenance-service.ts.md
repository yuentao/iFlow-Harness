## Responsibility
解析模型上下文窗口与成本五档权威来源，并在内存中记录 AI 补充模型数据的 provenance 标记。

## Coupled files
esbuild.mjs；注释提及 src/extension.ts，经由 ChatPanel 导入并引用 shared/。

## Contract
导出 UsageProvenanceService 及 UsageOverridesCache、AiMetadataStampEntry、UsageProvenanceServiceDeps。

## Invariants
不依赖 ChatPanel 实现类，所有依赖通过回调按调用时读取；AI 来源标记仅存内存不落盘。