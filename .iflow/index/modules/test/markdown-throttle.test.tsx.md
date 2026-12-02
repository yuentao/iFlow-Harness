## Responsibility
Regression test for the P2-2 streaming throttle in `Markdown`: the final text chunk must render even when the stream stops before the trailing timer fires.

## Coupled files
`webview/src/components/Markdown.tsx`, `webview/src/store.ts`

## Contract
Renders `Markdown` via `createRoot` with fake timers and a ~3000-char `LONG_PREFIX` text (200ms tier). Mocks `useChat` from `webview/src/store`; uses `IS_REACT_ACT_ENVIRONMENT`.

## Invariants
Throttle thresholds are >2000 chars → 200ms and >8000 → 400ms. Every update re-runs the effect and its cleanup cancels the armed timer, so a re-arm must happen on each chunk. The last chunk must render complete, not truncated.
