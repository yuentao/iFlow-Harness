## Responsibility
Defines web-search engine defaults.
## Coupled files
scripts/vendor-cli.mjs copies scripts/iflow-defaults into vendor defaults.
## Contract
Top-level engines, num, timeoutMs, bingHosts.
## Invariants
Engines are iflow, bing, ddg; num 15; timeoutMs 15000; Bing hosts include www.bing.com and cn.bing.com.