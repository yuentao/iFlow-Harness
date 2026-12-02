# test/web-search-timeout.test.ts

## Responsibility
Timeout regression test for `fetchPageText` and `searchWeb`, driven by a fake node:http/node:https request.

## Coupled files
Imports `src/acp/web-search.js`; mocks `node:http` request and captures the setTimeout callback.

## Contract
Fake request keeps a fetch pending until the captured timer fires; destroy() may emit or omit an 'error' event.

## Invariants
withResolveCounts wraps Promise to count resolutions, so tests observe how many times pending fetches settle.