## Responsibility
Webview host HTML shell. Provides the `#root` mount node and the aurora background layer.

## Coupled files
Module script entry is `/src/main.tsx` under the webview bundle. Stylesheets are injected by the bundle, not linked here.

## Contract
Language is `zh`. Title is `iFlow Harness（心流·驭光）`. Favicon is an inline `data:` URI.

## Invariants
The only script tag is `type="module"` pointing at the webview entry. Background blobs are decorative and `aria-hidden`.
