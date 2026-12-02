## Responsibility
钉住 QQ 消息固定走主会话的纯编排行为，覆盖排队、FIFO 注入、来源包裹与结果回传。

## Coupled files
`src/qq/service.js`、`src/qq/store.js`、`src/qq/config.js`、`src/qq/adapter/types.js`、`shared/qq-task.js`。

## Contract
用假 `QqServiceHost` 与内存存储驱动 `QqService`，断言 `buildQqMainPrompt`、`QQ_EMPTY_SUMMARY_NOTICE`、`QQ_MAIN_FINAL_EMPTY_NOTICE` 行为。

## Invariants
入站即回「已排队（第 N 位）」；忙时排队空闲后 FIFO 逐条注入；发送方 id 脱敏；停止后不二次回包；重启未执行项提示「请重发」。