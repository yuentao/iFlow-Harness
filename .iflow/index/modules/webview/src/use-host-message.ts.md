## Responsibility
React hook for subscribing to one Host-to-Webview message type.

## Coupled files
`./host-message-bus`; `../../shared/messages`; `react`.

## Contract
Exports `useHostMessage` generic hook. Handler is kept in a ref and refreshed each render.

## Invariants
One subscription per mount. Multiple subscribers run in registration order; unmount runs the disposer.