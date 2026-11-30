## Responsibility
Generates the 128x128 PNG extension icon from the SVG logo.
## Coupled files
Reads `media/iflow.svg`; writes `media/icon.png`.
## Contract
Uses Resvg with width 128 and rewrites SVG dimensions and transform before rendering.
## Invariants
Every SVG rewrite must match; a no-op rewrite throws an error.