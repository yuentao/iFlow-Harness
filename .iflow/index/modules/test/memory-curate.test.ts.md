## Responsibility
覆盖 `shared/memory-curate` 的托管事实解析、去重、预算裁剪与调度判定。

## Coupled files
无外部文件耦合；fixture 为内联 Markdown 字符串。

## Contract
`planCuration` 产出 dedupe 动作；`applyCurationPlan` 只改动托管区块。

## Invariants
围栏代码块内的条目不计为事实；其它 `## ` 区块内容保持不变。