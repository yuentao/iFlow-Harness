## Responsibility
网络搜索默认配置：引擎顺序、结果数量、超时与 Bing 域名。

## Coupled files
- scripts/vendor-cli.mjs 将 scripts/iflow-defaults 同步到 vendor/iflow-defaults。

## Contract
键：engines、num、timeoutMs、bingHosts。

## Invariants
engines 为 iflow、bing、ddg；num 为 15；timeoutMs 为 15000；bingHosts 为 www.bing.com 与 cn.bing.com。