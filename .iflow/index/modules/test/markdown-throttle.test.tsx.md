## Responsibility
Pins Markdown streaming throttle so the final chunk is never swallowed.

## Coupled files
`webview/src/components/Markdown`, `webview/src/store`

## Contract
Uses fake timers and ~3000-char text to exercise the 200ms throttle tier.

## Invariants
The final text renders when the stream stops before a trailing timer fires.