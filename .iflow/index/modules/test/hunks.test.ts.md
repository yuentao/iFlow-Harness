## Responsibility
验证 per-hunk keep/revert 的 hunk 计算与重放。

## Coupled files
shared/hunks.js、shared/messages.js。

## Contract
使用 computeHunks、diffRows、replayHunks、HUNK_MAX；以独立 oracle 比对重放结果。

## Invariants
无变化返回空 hunk；远距离改动可独立决定；CRLF 与 HUNK_MAX 边界受约束。