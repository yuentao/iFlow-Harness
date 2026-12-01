## Responsibility
提供宿主侧网页搜索与页面正文抓取，解析 Bing 和 DuckDuckGo 结果并解码 HTML 实体。

## Coupled files
shared/context-source.ts

## Contract
导出 searchWeb、fetchPageText、parseBingResults、parseDdgResults、decodeHtmlEntities 及配置/结果类型。

## Invariants
使用 node:http/https，限制重定向次数 MAX_REDIRECTS=3 与字节上限 MAX_PAGE_BYTES=2_000_000。