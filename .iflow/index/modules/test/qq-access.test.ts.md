## Responsibility
测试 QQ openid 掩码、允许列表条目规范化与序列化。

## Coupled files
shared/qq-access.js。

## Contract
maskQqOpenId 固定 8 星号并保留前后 4 位；短值整体覆盖；空值返回空串。

## Invariants
normalizeQqAllowEntry 接受裸字符串/对象并 trim note；非法结构返回 null。