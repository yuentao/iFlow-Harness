# scripts/iflow-defaults/web-search.json

## Responsibility
定义网页搜索默认引擎列表、数量、超时与 Bing 主机配置。

## Coupled files
被 scripts/vendor-cli.mjs 同步。

## Contract
含 engines(iflow/bing/ddg)、num(15)、timeoutMs(15000)、bingHosts。

## Invariants
bingHosts 仅包含 www.bing.com 与 cn.bing.com。