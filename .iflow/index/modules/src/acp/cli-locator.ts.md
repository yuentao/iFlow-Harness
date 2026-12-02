## Responsibility
定位主版本 >= 20 的 Node、组装 ACP 命令、初始化默认配置并设置 vendor 可执行权限。

## Coupled files
无已索引耦合文件。

## Contract
导出 `buildAcpCommand`、`locateNodeExecutable`、`concealNodeExecutable`、`resolveVendoredEntry` 等函数与接口。

## Invariants
`MIN_NODE_MAJOR` 为 20；`buildAcpCommand` 固定传入 `--experimental-acp` 与 `--stream`；`concealNodeExecutable` 复用文件副本。