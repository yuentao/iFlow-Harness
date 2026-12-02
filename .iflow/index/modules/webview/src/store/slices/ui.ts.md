## Responsibility
Zustand slice holding view-only UI state: init-index flag, editor theme, header scroll, focus mode and one-shot composer/memory draft requests.

## Coupled files
`webview/src/store/types.ts`

## Contract
Exports `UiSlice` and `createUiSlice: StateCreator<ChatStore, [], [], UiSlice>`. Provides `initIndexRunning`, `editorTheme`, `headerScrolled`/`setHeaderScrolled`, `focusMode`/`toggleFocusMode`, `composerDraftRequest`/`requestDraft`/`clearDraftRequest`, `memoryDraftRequest`/`requestMemoryDraft`/`clearMemoryDraft`.

## Invariants
`initIndexRunning` defaults to false for backward compatibility with old hosts. `clearDraftRequest`/`clearMemoryDraft` clear only on matching `seq`, avoiding stale clears.