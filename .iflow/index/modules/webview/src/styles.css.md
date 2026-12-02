## Responsibility
VSCode-native dark design system for the WebView, ported from the UI reference; all colors in oklch with accent derived from the product logo.

## Coupled files
`webview/src/App.tsx`

## Contract
Imports `tailwindcss` and declares an `@theme inline` block mapping design tokens to Tailwind `--color-*` variables. `:root` defines a radius scale (inner 4 / control 6 / card 8 / overlay 12 / bubble 16) and font stacks.

## Invariants
Latin glyphs resolve to Inter with CJK falling through to Source Han Sans. Nested corners step down one radius level.