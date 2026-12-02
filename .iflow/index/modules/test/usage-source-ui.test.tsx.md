# test/usage-source-ui.test.tsx

## Responsibility
Acceptance test for usage source display in the Composer usage chip; renders SessionUsageChip with a mocked store.

## Coupled files
Imports `webview/src/components/Composer`, `webview/src/store`, `webview/src/i18n` and `shared/messages`.

## Contract
jsdom environment; vi.mock replaces the useChat selector and i18n t(); usage()/withSources() build SessionUsageUi fixtures.

## Invariants
Asserts bar, cost and split prefixes; tooltip lists sources, time and links; missing data never shown as authoritative.