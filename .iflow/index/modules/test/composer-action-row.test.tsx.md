## Responsibility
Regression lock for composer bottom action row hover clipping and collapse-zone overflow classes.

## Coupled files
`webview/src/components/Composer`, `webview/src/components/ui`, `shared/messages`, `test/helpers/store-mock`

## Contract
Renders `Composer` in jsdom; checks bottom-row controls and zone overflow classes.

## Invariants
No ancestor of a bottom-row control may use vertical-clipping overflow; zones keep horizontal clip for collapse wipe.