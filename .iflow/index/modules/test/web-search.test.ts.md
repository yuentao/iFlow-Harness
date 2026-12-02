# test/web-search.test.ts

## Responsibility
Parser tests for Bing and DuckDuckGo result HTML plus HTML-entity decoding.

## Coupled files
Imports `decodeHtmlEntities`, `parseBingResults` and `parseDdgResults` from `src/acp/web-search.js`.

## Contract
Fixtures are trimmed Bing `<ol>` result blocks and DDG result divs; parsers accept a result limit and a snippet cap.

## Invariants
Title, url and snippet are read per block; DDG `uddg` links and entities are un-escaped; pages without blocks yield `[]`.