## Responsibility
Host-side web search and page fetch for the 「联网补充模型数据」 flow. Renders search-engine HTML into `WebSearchHit` and decodes page text.

## Coupled files
`shared/context-source.js` for `decodeResponseText` and `extractHtmlText`. `src/acp/complete.ts` is the intended model caller per file comments.

## Contract
Exports `WebSearchHit`, `WebSearchOptions`, `decodeHtmlEntities`, `parseBingResults`, `parseDdgResults`, `fetchPageText`, `searchWeb`. Both parsers default to limit 4 and snippet 320 chars.

## Invariants
Timeouts default to 8000 ms, redirects to 3, pages to 2 MB. `searchWeb` tries engines in order and returns the first non-empty hit list.