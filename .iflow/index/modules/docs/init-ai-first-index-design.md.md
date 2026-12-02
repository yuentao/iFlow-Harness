# docs/init-ai-first-index-design.md

## Responsibility
设计稿：将 `/init` 产物升级为 AI 优先、可索引、可增量的文档集合。目标、结构、流程与约束说明，不含实现代码。

## Coupled files
`src/panel/panel.ts`, `src/memory/knowledge.ts`, `src/memory/files.ts`, `prompts/system-prompt.md`, `shared/context-window.ts`, `src/acp/cli-tokens-limit.ts`, `src/acp/complete.ts`, `shared/session-state.ts`, `AGENTS.md`

## Contract
定义 `.iflow/index/` 布局：`manifest.json`、`root.md`、`modules/<id>.md`、`symbols.md`、`deps.md`、`incomplete.md`。字段固定、稳定排序、反引号路径引用。

## Invariants
沿用知识库 `index.md` + `manifest.json` 模式。唯一 `@` 引用为 `@.iflow/index/root.md` 注入 `AGENTS.md`。只重算变更节点与受影响祖先索引。
