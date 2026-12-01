## Responsibility
Locks the composer compress button: one button, one compressNow message per click, and full disabled-state coverage.

## Coupled files
- webview/src/components/Composer.tsx (Composer under test)
- shared/messages.ts (Block, SessionState, initialSessionState)
- test/helpers/store-mock.ts (store mock factory)

## Contract
Asserts a single click sends exactly one compressNow message after the local 1.5s debounce.

## Invariants
Disabled when session not ready, generating, stopping, compressing or empty. Icon is svg.lucide-chevrons-down-up.
