## Responsibility
wire-log 单测：凭据脱敏、frame 行序列化、环形缓冲容量与单行字节上限。

## Coupled files
src/panel/wire-log.js。

## Contract
断言 redactWireValue 处理嵌套键与值形状密钥；wireFrameLine 输出 {ts,dir,msg}；WireRingBuffer 按最旧优先 dump NDJSON。

## Invariants
脱敏不改原对象；不可解析 payload 退化为字符串处理；dump 受容量与行长限制。