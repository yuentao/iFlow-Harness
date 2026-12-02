# knip.json

## Responsibility
knip 配置：声明入口、项目文件集、忽略依赖与 vite 配置路径。

## Coupled files
`webview/src/main.tsx`, `webview/vite.config.ts`, `package.json`

## Contract
`entry` 含 `webview/src/main.tsx` 与 `scripts/**/*.mjs`。`project` 覆盖 `src/**/*.ts`、`shared/**/*.ts`、`prompts/**/*.ts`、`webview/src/**/*.{ts,tsx,css}`。`ignoreDependencies` 含 `node-notifier`。

## Invariants
`ignoreExportsUsedInFile: true`。`$schema` 指向 `https://unpkg.com/knip@6/schema.json`。
