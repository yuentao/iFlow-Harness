## Responsibility
Serves built webview static files over local HTTP for UI debugging.

## Coupled files
`webview/src/store.ts` supplies mock host demo snapshots when the page opens.

## Contract
Usage: `node scripts/serve-webview.mjs [port] [dir]`; defaults port 8791 and dir `webview/dist`.

## Invariants
Local debugging only; read-only; no auth; no traversal protection; do not expose port.