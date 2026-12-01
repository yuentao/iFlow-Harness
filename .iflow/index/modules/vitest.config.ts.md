## Responsibility
Vitest config with markdown-as-text plugin, vscode alias, and coverage thresholds.

## Coupled files
Aliases `vscode` to `test/vscode-stub.ts`. Mirrors esbuild markdown loader.

## Contract
Include test/**/*.test.{ts,tsx}; testTimeout and hookTimeout 10_000; maxWorkers 4; coverage provider v8.

## Invariants
Markdown loads as text. Vscode resolves to `test/vscode-stub.ts`. Coverage includes `src`, `shared`, `webview/src`.