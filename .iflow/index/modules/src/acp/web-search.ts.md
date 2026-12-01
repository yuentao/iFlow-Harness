## Responsibility
Host-side web search for the 联网补充模型数据 flow. Fetches Bing/DDG HTML and extracts hits or page text.
## Coupled files
Import outline references context-source helpers; no other changed file confirmed.
## Contract
Exports WebSearchHit/Options, decodeHtmlEntities, parseBingResults, parseDdgResults, fetchPageText, searchWeb.
## Invariants
Defaults: timeout 8000ms, limit 4, snippet 320 chars, max redirects 3, page bytes 2,000,000. Invalid HTML yields no hits.