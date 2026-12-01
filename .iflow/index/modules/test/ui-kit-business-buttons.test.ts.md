## Responsibility
Source-level regression tests that business components use UI kit Button instead of native button.
## Coupled files
Reads webview/src/components/DiffView.tsx and other webview/src component sources.
## Contract
Checks Button variant canvas, size sm, disabled/title/text; rejects native button in sliced blocks.
## Invariants
Uses node environment; anchor markers must exist; slices between unique markers.