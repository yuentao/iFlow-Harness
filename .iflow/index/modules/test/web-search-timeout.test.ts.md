## Responsibility
Timeout behaviour tests for `fetchPageText` and `searchWeb`: pending requests must reject once and not leak promise resolutions.

## Coupled files
`src/acp/web-search.ts`

## Contract
Mocks `node:http` / `node:https` with fake sockets whose `end()` is a no-op; fires the captured `setTimeout` callback manually.

## Invariants
Covers the bug case where `destroy()` emits no `error`. `withResolveCounts` asserts a bounded number of promise resolutions.