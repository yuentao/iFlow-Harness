## Responsibility
Renders the 128x128 transparent `media/icon.png` extension icon from `media/iflow.svg`.

## Coupled files
Reads `media/iflow.svg`. Writes `media/icon.png`. Depends on `@resvg/resvg-js`.

## Contract
`replaceChecked(source, pattern, replacement, label)` throws when a rewrite does not match the SVG.

## Invariants
Glyph scaled to 116/128 inside the viewBox for padding. Root width/height removed so fitTo scales by viewBox.
