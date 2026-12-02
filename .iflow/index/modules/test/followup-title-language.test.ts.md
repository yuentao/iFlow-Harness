## Responsibility
Pins the session-title language chain: locale → prompt constraint → generation validation → single retry/fallback, replacing char/word inference from the request text.

## Coupled files
`shared/turn-followup.ts`
`shared/session-state.ts`
`prompts/index.ts`
`test/vscode-stub.ts`

## Contract
Vitest suite over `buildFollowupPrompt`, `buildTitleRetryPrompt`, `resolveFollowupTitle`, `clampSessionLabel`, `loadPrompt`, `renderPrompt`. Uses `vi.fn` generators.

## Invariants
zh-cn/zh-tw pin Chinese with the 8 to 20 character rule; non-CJK locales use 6 to 10 words; en never mentions Simplified Chinese.
