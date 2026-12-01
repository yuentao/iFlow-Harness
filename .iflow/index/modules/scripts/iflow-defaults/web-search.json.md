## Responsibility
Defines default web-search engines and request limits.
## Coupled files
scripts/vendor-cli.mjs
## Contract
JSON config with engines, num, timeoutMs, and bingHosts.
## Invariants
engines iflow, bing, ddg; num 15; timeoutMs 15000; bingHosts www.bing.com and cn.bing.com.