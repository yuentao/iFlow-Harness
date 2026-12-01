## Responsibility
Guards webview message routing equivalence and exhaustiveness between `panel.ts` switch and `panel-routes.ts`.
## Coupled files
`src/panel/panel-routes.ts`, `src/panel/panel.ts`, `shared/messages.js`
## Contract
Asserts `WEBVIEW_ROUTES` keys equal `WebviewToHost` types; extracts case labels from `panel.ts` private methods.
## Invariants
`setCodeContext` is Host→Webview only; 90 routed types including `initIndexSkip`; 4 domain methods retain cases.