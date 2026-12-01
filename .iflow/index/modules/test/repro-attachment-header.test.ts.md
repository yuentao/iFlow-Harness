## Responsibility
复现附件头生产者与消费者不一致：英文附件头未被旧中文正则识别。

## Coupled files

## Contract
断言英文附件头与旧中文附件头分别调用 findCliHistoryCut 的结果。

## Invariants
测试不启动 CLI；只验证纯函数匹配行为。