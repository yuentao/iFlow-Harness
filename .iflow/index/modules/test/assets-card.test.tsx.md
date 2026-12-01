## Responsibility
Renders AssetCard in jsdom and tests state, editing, generation, copy, create, refresh, and delete flows.
## Coupled files
Depends on AssetCard component, React DOM, store, i18n mocks, and vitest.
## Contract
Mocks store send/notify and i18n; drives AssetSection through host messages.
## Invariants
Create form has mono body textarea and non-mono requirement textarea; confirm dialog portals to document.body.