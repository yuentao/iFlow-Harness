## Responsibility
Knip configuration declares workspaces, entry points, project globs and dependency ignore rules.
## Coupled files
`webview/src/main.tsx`, `scripts/**/*.mjs`, `webview/vite.config.ts`.
## Contract
Uses Knip v6 schema; ignores `node-notifier`; marks exports used in file as ignored.
## Invariants
Project covers `src`, `shared`, `prompts` and `webview` TypeScript sources.