## Responsibility
定位并构建 iFlow CLI 启动命令，含 vendored entry、Node 探测、默认配置与二进制可执行位保障。

## Coupled files
无

## Contract
`buildAcpCommand` 以 `--experimental-acp --stream` 启动 entry.js；导出 MCP allowlist flag/sentinel 常量。

## Invariants
`locateNodeExecutable` 要求 Node 主版本 ≥ 20。解析结果经 `LocatorPersistence` 缓存。
