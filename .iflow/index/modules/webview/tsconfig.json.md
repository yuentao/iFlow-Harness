## Responsibility
TypeScript configuration for the WebView build, covering `src` plus the shared host code and prompt markdown typings.

## Coupled files
`shared/messages.ts`, `prompts/md.d.ts`, `webview/vite.config.ts`

## Contract
Sets `target: ES2022`, `module: ESNext`, `moduleResolution: Bundler`, `jsx: react-jsx`, `strict`, `noEmit`; `types` are `vite/client` and `node`; `include` is `sr`, `../shared` and `../prompts/md.d.ts`.

## Invariants
`../shared` is type-checked wholesale; only browser-side WebView code is bundled by Vite. `md.d.ts` supplies the ambient `*.md` declaration for prompt template imports.