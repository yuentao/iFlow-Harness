## Responsibility
单元测试 `src/memory/maintenance-meta.js` 的元数据加载容错、触达与剪枝。

## Coupled files
`src/memory/maintenance-meta.js`

## Contract
覆盖 `loadMeta`、`emptyMeta`、`touchFact`、`pruneMeta`、`saveMeta`、`factFingerprint`、`maintenanceMetaPath`。缺失或损坏的 sidecar 返回 `{ version: 1, facts: {} }`。

## Invariants
畸形事实条目被丢弃、有效条目保留。指纹归一化让 `Use  pnpm.` 与 `use pnpm` 同键。