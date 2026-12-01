## Responsibility
覆盖 `src/memory/maintenance-meta` 的 sidecar 读取、写入、touch 与 prune。

## Coupled files
仅用 `node:fs`、`node:os`、`node:path` 创建临时 home 目录。

## Contract
缺失、损坏或版本不符时返回 `{ version: 1, facts: {} }`；`pruneMeta` 按活跃事实裁剪。

## Invariants
畸形 fact 条目被丢弃而有效条目保留；指纹归一化后同一事实只留一个 key。