## Responsibility
Vite configuration for building the webview bundle.

## Coupled files
`webview/src/styles.css`; `@vitejs/plugin-react`; `@tailwindcss/vite`.

## Contract
Exports `defineConfig`. Build uses `dist`, `emptyOutDir`, React and Tailwind plugins, and `manualChunkName`.

## Invariants
Vendor chunks split react, markdown, sanitize and icons. React stays initial; do not revert on bundle bytes alone.