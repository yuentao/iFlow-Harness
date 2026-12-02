## Responsibility
Regression sweep for streaming scan of ```super-agent-actions fences: drives `extractSuperActions` with the same chunk-accumulation as `panel.ts` `scanSuperActions` at every split position.

## Coupled files
`shared/super-agent.ts`, `src/panel/panel.ts`

## Contract
`feed()` appends chunks and advances `offset` from the returned `end`. Helpers enumerate every two-way and three-way split. Also checks invalid blocks and `extractSuperDirectives`.

## Invariants
`end` must never pass an unresolved valid fence. Conclusions must not drift with chunk size, and no action executes twice.
