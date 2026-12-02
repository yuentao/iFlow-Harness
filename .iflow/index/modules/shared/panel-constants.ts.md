## Responsibility
Centralizes shared panel and Super Agent host timeouts and limits with zero VSCode dependencies.

## Coupled files
Consumed by `src/` panel and super-agent host code that previously duplicated these values.

## Contract
Exports `APPROVAL_TIMEOUT_MS` (5 min), `INTERNAL_PROMPT_TIMEOUT_MS` (180s), `INTERNAL_PROMPT_IDLE_MS` (90s), `MEMORY_EXTRACT_TIMEOUT_MS` (90s), `KNOWLEDGE_PROMPT_TIMEOUT_MS` (180s), `KNOWLEDGE_PROMPT_IDLE_MS` (90s), `INIT_INDEX_SKIP_BUTTON_DELAY_MS` (30s), `SUPER_ARCHIVE_THROTTLE_MS` (800), `SUPER_HEARTBEAT_MS` (1_500), `RESTORE_SETTLE_TIMEOUT_MS` (120s).

## Invariants
Values keep their original magnitudes. Constants are the single definition point; no mirrors elsewhere.