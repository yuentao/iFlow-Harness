# test/markdown-throttle.test.tsx

## Responsibility
Guards Markdown streaming throttle: the final chunk must render when the stream stops before its timer fires.

## Coupled files
`webview/src/components/Markdown.tsx` under test; `webview/src/store.ts` mocked with `useChat`.

## Contract
Fake timers drive ~3000-char text through the 200ms tier; asserts final text appears after the last update.

## Invariants
React 19 act environment flag set. Root unmounted and container removed in `afterEach`.