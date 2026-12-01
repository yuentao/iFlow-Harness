## Responsibility
宿主侧联网搜索：抓取 Bing/DDG 结果并提取页面正文。

## Coupled files
`shared/context-source.js` 提供 decodeResponseText 与 extractHtmlText。

## Contract
导出 WebSearchHit、WebSearchOptions、decodeHtmlEntities、parseBingResults、parseDdgResults、fetchPageText、searchWeb。

## Invariants
默认超时 8s、结果上限 4、片段 320 字符；重定向上限 3，页面上限 2MB。