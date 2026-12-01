## Responsibility
jsdom tests for transcript image grid and in-panel lightbox.

## Coupled files
webview/src/components/ui, webview/src/components/MessageList, shared/messages.

## Contract
Renders ImageLightbox and MessageList; checks Esc close, arrow navigation, focus return, error states.

## Invariants
Only data:image URLs render; released images keep placeholder with accessible name; multi-image grid is 2 columns.