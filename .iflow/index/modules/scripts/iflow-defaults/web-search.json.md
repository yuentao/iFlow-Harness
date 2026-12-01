## Responsibility
网络搜索配置，定义搜索引擎、结果数与超时。

## Coupled files
scripts/vendor-cli.mjs

## Contract
JSON 字段：engines、num、timeoutMs、bingHosts。

## Invariants
engines=iflow/bing/ddg；num=15；timeoutMs=15000；bingHosts=www.bing.com、cn.bing.com。