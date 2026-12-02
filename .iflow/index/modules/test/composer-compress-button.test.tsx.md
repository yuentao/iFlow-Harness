## Responsibility
Locks composer compress-context button behavior: single message per click, debounce, disabled states, and icon.

## Coupled files
`webview/src/components/Composer`, `webview/src/components/ui`, `shared/messages`, `test/helpers/store-mock`

## Contract
Renders `Composer`; checks one `compressNow` send, compress label, and `lucide-chevrons-down-up` icon.

## Invariants
Single button; click sends one message; disabled for not-ready, generating, stopping, compressing, or no-content states.