## Responsibility
Vite build configuration for the WebView panel, including React and Tailwind plugins plus a vendor chunk split.

## Coupled files
`webview/src/styles.css`

## Contract
Exports `defineConfig({ plugins: [react(), tailwindcss()], build: { outDir: "dist", emptyOutDir: true, ... } })`. `manualChunkName` maps module ids to `vendor-react`, `vendor-markdown`, `vendor-sanitize`, `vendor-icons`.

## Invariants
Vendor chunks remain statically imported by the entry, so the split does not defer code. The split must not be reverted on bundle bytes alone — re-run the A/B measurement documented in the file.