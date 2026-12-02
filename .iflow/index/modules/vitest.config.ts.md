## Responsibility
Vitest config for markdown loader, vscode stub alias, timeouts, worker limit, and coverage thresholds.

## Coupled files
Imports node:fs, node:path, and vitest/config; aliases `vscode` to `test/vscode-stub.ts`.

## Contract
Defines `iflow-md-text` plugin, test include, 10s timeouts, `maxWorkers` 4, and v8 coverage thresholds.

## Invariants
`.md` loader mirrors esbuild text loader; vscode alias replaces module; coverage includes src, shared, webview/src.