## Responsibility
`InitIndexCard` lifecycle test: asserts the card persists in completed and failed states, is not auto-dismissed, and resets per session.
## Coupled files
`webview/src/components/InitIndexCard.tsx`, `test/helpers/store-mock.ts`
## Contract
Uses jsdom; `vi.mock` of `webview/src/store` via hoisted store mock; renders with `react-dom/client` `createRoot`.
## Invariants
Dispatches `initIndexProgress` messages through `window` `MessageEvent`; clears `blocks` and sets `sessionId` in `beforeEach`.
