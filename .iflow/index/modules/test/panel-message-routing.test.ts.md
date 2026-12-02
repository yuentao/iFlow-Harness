# test/panel-message-routing.test.ts

## Responsibility
Equivalence and exhaustiveness guard for the webview→host router: route-table keys must equal `WebviewToHost` types and the pre-refactor switch case list.

## Coupled files
`src/panel/panel-routes.ts` — `WEBVIEW_ROUTES`, `WEBVIEW_ROUTE_TYPES`, `assertAllWebviewTypesRouted`.
`src/panel/panel.ts` — source text parsed by `methodBody` / `caseLabels`.
`shared/messages.ts` — `WebviewToHost`.

## Contract
Reads `panel.ts` from disk, extracts each `private async <method>(msg: WebviewToHost)` body, and compares sorted case labels with `EXPECTED_CASES` and `DOMAIN_CASES`.

## Invariants
Static type assertions (`assertListComplete`, `assertSetCodeContextNotWebviewToHost`) must compile; new or renamed message types require explicit list updates.
