# test/super-store-write-tracking.test.ts

## Responsibility
用可开关的内存文件层验证 super-store 的写入计数与 lastWritten 有界（LRU 淘汰）行为。

## Coupled files

## Contract
vi.mock 包装 node:fs 与 node:fs/promises，默认透传；enabled 时用 Map 承接写调用。断言 writeSuperSessionArchive 与 writeSuperTranscriptSnapshot。

## Invariants