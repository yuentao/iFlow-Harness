## Responsibility
Configures Vite build for WebView with React and Tailwind plugins and vendor chunk splitting.
## Coupled files
No local file imports confirmed in excerpt.
## Contract
Exports defineConfig with plugins react() and tailwindcss(), build outDir dist, emptyOutDir true, manualChunkName.
## Invariants
Vendor chunks are vendor-react, vendor-markdown, vendor-sanitize, vendor-icons; chunks stay statically imported by entry.