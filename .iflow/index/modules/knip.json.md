## Responsibility
Knip configuration for workspace entry and project file discovery.

## Coupled files
`webview/src/main.tsx`, `webview/vite.config.ts`

## Contract
Entry includes `webview/src/main.tsx` and `scripts/**/*.mjs`; project covers source and webview files.

## Invariants
`node-notifier` is ignored as a dependency; Vite config is declared.