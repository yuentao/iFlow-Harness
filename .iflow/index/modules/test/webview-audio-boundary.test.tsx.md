# test/webview-audio-boundary.test.tsx

## Responsibility
Frontend stability regression for notification-audio context, error-boundary self-heal throttling and inbound block normalisation.

## Coupled files
Imports `webview/src/App`, `webview/src/components/ErrorBoundary`, `webview/src/store` and `shared/messages`; jsdom environment.

## Contract
Fake AudioContext, Gain and Oscillator classes, a rejecting variant, a ResizeObserver stub and a console.error spy wrap every render.

## Invariants
Asserts render-error throttling, no unhandled audio rejections, and normalised snapshot/blockPatch blocks.