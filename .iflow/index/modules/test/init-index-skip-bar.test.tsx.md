## Responsibility
`InitIndexCard` phase test: running, skipped, completed and failed all render inside one card with title, progressbar, count summary and no minimise button.
## Coupled files
`webview/src/components/InitIndexCard.tsx`, `test/helpers/store-mock.ts`
## Contract
Injects host status line with `systemKind=init-index`; posts `initIndexProgress` through the real host message bus on `window`.
## Invariants
Card located by `[data-testid="init-index-card"]`; progressbar located by `[role="progressbar"]`.
