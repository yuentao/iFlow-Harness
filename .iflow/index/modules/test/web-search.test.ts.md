## Responsibility
web-search 解析器单测：Bing/DDG 结果块、数量与摘要上限、HTML 实体解码。

## Coupled files
src/acp/web-search.js。

## Contract
调用 parseBingResults、parseDdgResults、decodeHtmlEntities，断言 title/url/snippet 字段与 limit 生效。

## Invariants
无结果块的页面返回空数组；DDG 跳转链接解出 uddg 目标；实体如 &amp; 与 &#x2F; 被解码。