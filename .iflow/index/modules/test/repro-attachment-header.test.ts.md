## Responsibility
复现附件头生产者与消费者不一致：生产者写英文头，消费者仍匹配中文头。

## Coupled files
`shared/session-state.js`、`src/panel/panel.ts`。

## Contract
用 `findCliHistoryCut` 处理英文 `PRODUCED` 与旧中文 `OLD` 两种用户消息。

## Invariants
英文生产者输出不被消费者识别；旧中文头被识别，说明消费者是过期一侧。