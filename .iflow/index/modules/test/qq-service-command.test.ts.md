## Responsibility
覆盖 QqService 命令处理：help、未知子命令、status 列表与短 id 解析、绑定/验证码/刷新回执。

## Coupled files

## Contract
断言 status 无编号只回最近 5 条并按 updatedAt 倒序；短 id 唯一命中、歧义、未找到；五次点击单消息。

## Invariants
已送达任务不因 start() 重启补发结果摘要；短 id 展示与命令参数分离。