## Responsibility
End-to-end probe for the web-search refactor using the vendored CLI bundle.

## Coupled files
`vendor/iflow-cli/bundle/entry.js`; uses Node `child_process` and `readline`.

## Contract
Run with working credentials; `IFLOW_WS_ENGINES=bing` forces search and `IFLOW_WEB_SEARCH=0` reverts.

## Invariants
Search output must lack auth-rejection codes; the reverted path is logged but not asserted.