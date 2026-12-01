## Responsibility
Tests the `AssetSection` webview component for asset listing, editing, creation, refresh, and AI generation.
## Coupled files
`webview/src/components/AssetCard`; `webview/src/store`; `webview/src/i18n`; `test/assets-card.test.tsx`.
## Contract
Uses React DOM, jsdom, vitest mocks; asserts asset state, content, save, delete, and generated messages.
## Invariants
Create form has body and requirement textareas. Copy raw TOML handles rejection. New and refresh buttons render.