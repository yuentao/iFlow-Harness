## Responsibility
Tailwind entry and design-system stylesheet for the webview.

## Coupled files
`webview/vite.config.ts`.

## Contract
Imports `tailwindcss`. Defines `@theme inline` color, radius and font tokens plus `:root` custom properties.

## Invariants
Colors use oklch; accent derives from `#675cff`. Radius scale: inner 4, control 6, card 8, overlay 12, bubble 16.