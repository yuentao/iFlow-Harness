## Responsibility
Provides the Zustand UI slice for webview view state and one-shot draft requests.

## Coupled files
`webview/src/store/types.ts`; `zustand`.

## Contract
Exports `UiSlice` and `createUiSlice`. State includes index status, theme, header scroll, focus mode, composer and memory drafts.

## Invariants
`initIndexRunning` defaults false for old hosts. Draft requests use increasing `seq`; clear only matching `seq`.