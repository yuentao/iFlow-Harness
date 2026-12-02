## Responsibility
Tests shared context-source helpers: truncation, fences, folder listing, diagnostics, git status, HTML/meta, decode.

## Coupled files
`shared/context-source.js`, `shared/messages.js`, `vitest`.

## Contract
Covers truncation, fencing, section order, folder listing cap, diagnostic/git formatting, HTML/meta/decoding, URL checks.

## Invariants
No slash-leading prefix; card order retained; empty cards skipped; fences outgrow backticks; folder listing capped.