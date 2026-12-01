## Responsibility
配置 webview 的 Vite 构建：React、Tailwind 插件与 vendor chunk 拆分。
## Coupled files
webview/src/styles.css
webview/tsconfig.json
## Contract
导出 defineConfig；manualChunkName 按 VENDOR_CHUNKS 返回 vendor-react、vendor-markdown、vendor-sanitize、vendor-icons。
## Invariants
输出目录为 dist 且 emptyOutDir 为 true；vendor 拆分保持静态导入以缩短首屏关键路径。