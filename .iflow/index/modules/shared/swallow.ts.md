## Responsibility
统一吞错助手：把 best-effort 路径上的失败带 tag 写入 output channel，绝不抛出。

## Coupled files
无 import 边；依赖最小 `SwallowLogger` 表面（`warn`），实际由宿主 output channel 提供。

## Contract
导出 `swallow(log, tag, err): void` 与 `SwallowLogger` 接口。

## Invariants
日志自身异常被静默捕获。错误描述取 `message`/`name`，字符串原样，其它 `JSON.stringify` 兜底。
