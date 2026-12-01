## Responsibility
Generates media/icon.png from media/iflow.svg at 128x128 with transparent padding.
## Coupled files
Reads media/iflow.svg; writes media/icon.png.
## Contract
Strips root SVG dimensions, wraps paths in a centered scaled group, and renders PNG via @resvg/resvg-js.
## Invariants
Every SVG rewrite must match or throw; icon PNG is 128x128; run npm run icon after logo changes.