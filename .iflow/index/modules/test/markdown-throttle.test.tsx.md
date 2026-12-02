## Responsibility
Pins the markdown streaming throttle so the final update is rendered after a stream stops.

## Coupled files
`webview/src/components/Markdown.tsx`, `webview/src/store`.

## Contract
Long text uses reduced parse cadence; fake timers exercise 200ms and 400ms tiers.

## Invariants
A trailing timer is always armed for the last chunk. Unmount clears timers and root.