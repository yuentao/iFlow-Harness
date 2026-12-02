## Responsibility
Host-side web search for the 联网补充模型数据 flow. Exports search, fetch and Bing/DDG parsers.
## Coupled files
Imports node:http and node:https. Imports ../../shared/context-source.js for decodeResponseText and extractHtmlText.
## Contract
Exports WebSearchHit, WebSearchOptions, decodeHtmlEntities, parseBingResults, parseDdgResults, fetchPageText, searchWeb.
## Invariants
Defaults: 8s timeout, 4 hits, 320-char snippets, 3 redirects, 2 MB page cap.