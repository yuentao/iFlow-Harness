## Responsibility
覆盖 `maintenance-meta` 的 sidecar 加载、事实触碰、指纹归一、修剪与保存。

## Coupled files
`src/memory/maintenance-meta.js`。

## Contract
`loadMeta` 缺失或损坏时返回 `{ version: 1, facts: {} }`；`touchFact` 更新首见/末见与计数。

## Invariants
同一指纹多次触碰只保留一条；`pruneMeta` 移除不在存活列表的事实；非法版本与形状回退为空。