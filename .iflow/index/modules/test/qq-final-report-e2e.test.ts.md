## Responsibility
QQ 完整汇报端到端回归，覆盖入站、注入委派、进度正文到最终完整汇报的投递链路。

## Coupled files
`src/qq/service.js`、`src/qq/store.js`、`src/qq/config.js`、`src/qq/adapter/types.js`、`shared/qq-task.js`。

## Contract
用内存存储与假宿主驱动 `QqService`，断言最终 delivered 含完整汇报正文。

## Invariants
最终答复不被相似去重吞掉；修复前因 `suppressDelivery` 失败，移除后通过。