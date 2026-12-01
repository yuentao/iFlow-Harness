## Responsibility
渲染会话 token 用量 chip：上下文占用条、成本、来源与明细提示。
## Coupled files
被 webview/src/components/ComposerToolbar.tsx 引用（同批新增）。
## Contract
导出 SessionUsageChip；内部 useUsage 以 primitive selector 读取 useChat 的 usage 字段。
## Invariants
usage 字段缺失时隐藏；contextWindow>0 才计算占用百分比；非权威估算会标注。