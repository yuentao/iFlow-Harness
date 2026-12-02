## Responsibility
Verifies the transcript image grid and in-panel `ImageLightbox` behavior for multimodal messages.

## Coupled files
Imports `webview/src/components/MessageList`, `webview/src/components/ui`, and `shared/messages`.

## Contract
Checks grid thumbnails, in-panel lightbox, Esc/arrow keys, focus return, `data:image/` filtering, and error states.

## Invariants
Only `data:image/` sources render; non-image or released images keep placeholders; Esc closes the lightbox.