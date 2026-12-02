## Responsibility
Renders `media/icon.png` (128x128, transparent padding) from `media/iflow.svg` using resvg.

## Coupled files
`media/iflow.svg`
`media/icon.png`
`package.json`

## Contract
Removes the root `width`/`height` attributes, wraps opening `<path>` in a translate+scale `<g>` and closes it before `</svg>`, then writes the PNG via `Resvg` `fitTo` width 128.

## Invariants
Every rewrite pattern must actually match; a no-op replace throws. Padding ratio is 116/128. VSCode extension icons must be PNG, so SVG alone is insufficient.