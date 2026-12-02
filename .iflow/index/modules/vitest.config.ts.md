## Responsibility
Vitest configuration. Adds an inline plugin that loads `.md` files as text to mirror the esbuild loader contract. Aliases `vscode` to the test stub.

## Coupled files
Aliases `vscode` to `test/vscode-stub.ts`. Test include glob is `test/**/*.test.{ts,tsx}`. Coverage includes `src`, `shared` and `webview/src`.

## Contract
Global `testTimeout` and `hookTimeout` are 10s. `maxWorkers` is 4 with default per-file isolation. Coverage provider is v8 with text and lcov reporters.

## Invariants
Coverage thresholds: lines 78, functions 74, statements 75, branches 68. `--no-isolate` is forbidden because `vi.mock` would leak across files.
