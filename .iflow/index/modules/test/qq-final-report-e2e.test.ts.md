## Responsibility
QQ 完整汇报端到端判别用例（回归 84e0501）：入站 → 注入委派 → 进度正文 → 汇总轮，断言最终 delivered 含完整汇报正文。

## Coupled files
`src/qq/service.js`、`src/qq/store.js`、`shared/qq-task.js`、`src/qq/config.js`、`src/qq/adapter/types.js`

## Contract
使用 `QqService`、`QqTaskStore`/`QqTaskEvent`/`QqTaskIndexEntry`/`QqTaskRecord` 与内存假 store 记录 injections 与 delivered。

## Invariants
最终答复侧相似去重存在时该用例失败，移除后通过。完整汇报不得被 suppressDelivery 吞掉。