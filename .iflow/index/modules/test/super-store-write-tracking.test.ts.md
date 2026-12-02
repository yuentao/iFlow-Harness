## Responsibility
契约测试 `src/panel/super-store.ts` 的归档写入追踪：内存文件层、内容去重与有界 LRU。

## Coupled files
`src/panel/super-store.ts`；mock `node:fs`、`node:fs/promises`；使用 `tmpdir` 与 `readdir`。

## Contract
覆盖归档/快照写入、`superStoreWriteTrackingSizes`、`superSessionsDir`、`superSessionFileName`。

## Invariants
命中缓存跳过写；有界追踪按 LRU 淘汰；写仍走真实代码路径，仅文件系统替换为内存 Map。