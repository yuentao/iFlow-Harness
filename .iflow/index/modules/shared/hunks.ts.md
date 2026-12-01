## Responsibility
计算行级 diff，合并为 hunk，并支持按 hunk 选择重放。

## Coupled files
shared/messages.ts。

## Contract
导出 HUNK_MAX、DiffOp、diffRows、computeHunks、replayHunks。

## Invariants
HUNK_MAX 为 200；相邻改动间隔不超过 3 行即合并；无改动时 computeHunks 返回 null。