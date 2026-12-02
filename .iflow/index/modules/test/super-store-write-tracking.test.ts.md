## Responsibility
验证 `src/panel/super-store.ts` 归档写入路径（临时文件→rename、内容去重、LRU 记账），用内存 fs 层压低盘 IO。

## Coupled files
`src/panel/super-store.ts`

## Contract
对 `node:fs` 与 `node:fs/promises` 加默认完全透传的 `vi.mock`，仅 LRU 用例开内存模式。调用 `writeSuperSessionArchive`、`writeSuperTranscriptSnapshot`、`superStoreWriteTrackingSizes`、`superSessionsDir`、`superSessionFileName`。

## Invariants
内存模式仍走同一条真实代码路径，`lastWritten` 有界与淘汰语义断言保持真实。磁盘写入次数仅在命中缓存时跳过。
