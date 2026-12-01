## Responsibility
jsdom regression lock: no ancestor of a composer bottom-row control may declare a vertical-clipping overflow utility.

## Coupled files
- webview/src/components/Composer.tsx (Composer under test)
- shared/messages.ts (ModelInfoUi, SessionState)
- test/helpers/store-mock.ts (store mock factory)

## Contract
Asserts bottom-row controls expose expected aria labels and collapse zones keep horizontal-only overflow clipping.

## Invariants
jsdom has no layout, so the invariant is locked on class names. React act environment is declared.
