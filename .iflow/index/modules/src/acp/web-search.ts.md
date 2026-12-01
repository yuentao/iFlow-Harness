## Responsibility
Parses web search results from Bing and DuckDuckGo HTML.
## Coupled files
No coupled changed files confirmed in bounded outline.
## Contract
Exports WebSearchHit, WebSearchOptions, decodeHtmlEntities, parseBingResults, parseDdgResults.
## Invariants
Redirects are capped at three and page bytes at 2,000,000.