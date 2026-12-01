## Responsibility
回归 QQ 出站「占位烧掉真实答复」与「中间正文被节流后不补发」两个缺陷。

## Coupled files

## Contract
覆盖 completeMainFinalAnswer、deliverResult、deliverProgressLike；验证占位后真实最终答复仍投递，节流后中间正文可补发。

## Invariants
不改入站/待审核队列/接管冻结语义；QQ_MAIN_FINAL_EMPTY_NOTICE 与 QQ_PROGRESS_REFRESH_MIN_INTERVAL_MS 行为受钉住。