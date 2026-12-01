## Responsibility
Parser tests for Bing and DuckDuckGo web-search HTML.
## Coupled files
src/acp/web-search.js
## Contract
Checks title, URL, snippet extraction, limit/snippet caps and entity decoding.
## Invariants
Empty result pages return an empty list; snippet cap applies.