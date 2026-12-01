## Responsibility
Timeout regression tests for web search and page fetch.
## Coupled files
src/acp/web-search.js
## Contract
Covers pending requests, timeout callbacks and destroy-without-error resolution counts.
## Invariants
Fake HTTP sockets capture `setTimeout`; `destroy()` may emit no error.