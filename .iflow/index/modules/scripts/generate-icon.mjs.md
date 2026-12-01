## Responsibility
Generates media/icon.png from media/iflow.svg.

## Coupled files
media/iflow.svg, media/icon.png, package.json

## Contract
Rewrites SVG size and scales path; Resvg outputs 128x128 PNG.

## Invariants
replaceChecked throws when pattern is absent; padding ratio 116/128.