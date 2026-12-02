## Responsibility
Parser tests for Bing/DDG result pages and HTML entity decoding in the web-search module.

## Coupled files
`src/acp/web-search.ts`

## Contract
Exercises `parseBingResults` (result blocks, limit, snippet cap), `parseDdgResults` (entity un-escaping, redirect URLs), `decodeHtmlEntities`.

## Invariants
Pages without result blocks yield `[]`. Bing snippet cap respected. Entities `&amp;`, `&lt;`, `&gt;`, `&quot;`, `&#39;`, `&#x2F;` decoded.