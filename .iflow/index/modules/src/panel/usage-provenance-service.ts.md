## Responsibility
解析上下文窗口与成本的用量来源，并维护 AI 补充元数据戳。

## Coupled files
依赖 shared/context-window、shared/model-metadata、shared/messages、shared/session-state 与 acp/cli-tokens-limit（摘录导入）。

## Contract
导出 UsageProvenanceService、缓存/戳/依赖接口；读取设置、解析窗口与成本权威链、记录 AI 补充戳。

## Invariants
服务不写设置；panel 值通过调用时回调读取；AI 戳仅内存；重启丢失戳但保留用户覆盖值。