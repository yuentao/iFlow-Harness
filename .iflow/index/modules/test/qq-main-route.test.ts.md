## Responsibility
QQ 主会话路由行为锚点：入站回「已排队（第 N 位）」、忙时 FIFO 排队注入、来源包裹正文与结果只回自己那一轮。

## Coupled files
`src/qq/service.js`、`src/qq/store.js`、`shared/qq-task.js`、`src/qq/config.js`、`src/qq/adapter/types.js`

## Contract
使用 `QqService`、`buildQqMainPrompt`、`QQ_EMPTY_SUMMARY_NOTICE`、`QQ_MAIN_FINAL_EMPTY_NOTICE` 与假注入宿主。

## Invariants
主会话忙时排队、空闲后按 FIFO 逐条注入，不并发。停止后不再二次回包；重启后未执行的排队项告知「请重发」。