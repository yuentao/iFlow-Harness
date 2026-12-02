## Responsibility
锁定附件块头生产者与消费者的协议契约：`findCliHistoryCut` 必须识别当前与旧版附件头。

## Coupled files
`shared/session-state.ts`, `shared/messages.ts`, `prompts/index.ts`

## Contract
断言 `findCliHistoryCut(history, texts, 0)` 返回 `truncate` 与 index；前缀或空文件列表不算附件块。

## Invariants
头与文件列表缺一不可；旧版中英文头仍可定位 turn。
