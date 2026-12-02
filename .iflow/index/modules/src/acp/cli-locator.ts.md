## Responsibility
定位并构造 iFlow CLI 的 ACP 命令、vendor 入口、默认配置、Node 运行时探测与隐藏。

## Coupled files
摘录未给出 import 边。

## Contract
导出 `resolveVendoredEntry`、`buildAcpCommand`、`ensureIflowDefaultConfigs`、`ensureVendorBinariesExecutable`、`locateNodeExecutable`、`concealNodeExecutable`、`configureLocatorPersistence` 与 MCP allowlist 常量。

## Invariants
ACP 参数含 `--experimental-acp --stream`。Node 候选需 major ≥ 20。探测与隐藏结果有缓存与并发去重。默认配置写入 `IFLOW_HOME`，缺省 `~/.iflow`。
