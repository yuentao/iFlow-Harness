## Responsibility
Pins locale → prompt constraint → post-generation validation → retry/fallback chain for AI session title language.

## Coupled files
Imports prompts/index.js, shared/session-state.js, shared/turn-followup.js, and vitest.

## Contract
Checks template language constraint, locale pinning, CJK vs word rules, buildTitleRetryPrompt, resolveFollowupTitle fallback.

## Invariants
zh-cn→Simplified Chinese (8–20 chars); en→English (6–10 words); failed generation retries once then falls back.