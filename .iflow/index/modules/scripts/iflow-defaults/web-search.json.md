## Responsibility
定义 Web 搜索默认参数配置。

## Coupled files
scripts/vendor-cli.mjs 负责同步该默认配置。

## Contract
含 engines、num、timeoutMs、bingHosts 字段。

## Invariants
engines 为 iflow、bing、ddg；num 为 15，timeoutMs 为 15000。