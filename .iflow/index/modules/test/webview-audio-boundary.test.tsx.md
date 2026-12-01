## Responsibility
Frontend stability regression for audio context, error boundary and block normalization.
## Coupled files
shared/messages, webview/src/App, webview/src/components/ErrorBoundary, webview/src/store, webview/src/i18n
## Contract
Covers prompt sound context, error-boundary self-heal throttle and snapshot/blockPatch handling.
## Invariants
Uses fake AudioContext/Oscillator/Gain and observer stubs in jsdom.