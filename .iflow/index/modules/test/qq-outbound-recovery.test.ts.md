## Responsibility
回归测试：验证占位答复后真实最终答复可补投、中间正文节流后可补发两个出站内容丢失缺陷。

## Coupled files
`src/qq/service.ts`, `src/qq/store.ts`, `src/qq/config.ts`, `src/qq/adapter/types.ts`, `shared/qq-task.ts`

## Contract
导出无；依赖 `QQ_MAIN_FINAL_EMPTY_NOTICE`、`QQ_PROGRESS_REFRESH_MIN_INTERVAL_MS` 与内存 MemoryStore 夹具。

## Invariants
占位投递后真实最终答复仍有一次二次投递。中间正文被节流/指纹去重压掉后可补发。不触碰入站、待审核队列、接管冻结语义。
