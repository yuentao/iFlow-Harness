## Responsibility
Repro for the enhance-prompt "internal prompt timeout": exercises the direct OpenAI-compatible path via `streamChatCompletion` with the same profile resolution and ceiling/idle/salvage semantics as panel `runInternalPrompt`.

## Coupled files
`test/fixtures/repro-approval-timeout.mjs`

## Contract
Reads `~/.iflow/settings.json` apiProfiles; flags `--profile=<name>` and `--plain`. Timeout `180_000`ms, idle `90_000`ms. Exits 2 when the profile lacks baseUrl/apiKey.

## Invariants
Settles `complete`, `timeout` or `stalled` reasons with non-empty text are salvageable. File mentions are stripped before the rewrite request is sent.
