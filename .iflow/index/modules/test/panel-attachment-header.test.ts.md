## Responsibility
Producer/consumer contract test that `findCliHistoryCut` recognises the agent attachment header the panel appends, plus legacy zh/en header variants.

## Coupled files
`shared/session-state.ts`, `shared/messages.ts`, `prompts/index.ts` (`EFFICIENCY_TURBO_PROMPT`, `EFFICIENCY_STEADY_PROMPT`).

## Contract
A current `AGENT_ATTACHMENT_HEADER` block returns `{ kind: "truncate", index: 0 }`; legacy Chinese/English headers still match; a bare prefix or bare header returns `{ kind: "skip" }`.

## Invariants
Producer (`src/panel/panel.ts`) and consumer (`findCliHistoryCut`) must share the header literal; drift degrades deletion to transcript-only.
