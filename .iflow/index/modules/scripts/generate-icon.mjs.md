## Responsibility
Generates `media/icon.png` (128x128 transparent) from `media/iflow.svg` using Resvg.

## Coupled files
`media/iflow.svg`; `media/icon.png`; depends on `@resvg/resvg-js`.

## Contract
Rewrites SVG root sizing and wraps paths in a centered scaled group before PNG render.

## Invariants
Each replacement must match exactly once; missing pattern throws; padding is 116/128.