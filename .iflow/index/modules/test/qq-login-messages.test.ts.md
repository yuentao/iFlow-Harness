## Responsibility
Vitest suite for `isQrDataUrl` QR data-URL guard and for compile-time asserts on QQ login message direction types.

## Coupled files
`shared/messages.js` provides `isQrDataUrl` and `QR_DATA_URL_PREFIX`; `vitest` provides `describe`, `expect`, `it`.

## Contract
Exports seven type-level asserts, e.g. `AssertQrLoginQrOnHost`, pinning QQ login message direction.

## Invariants
`isQrDataUrl` accepts only `data:image/png;base64,` with valid base64; rejects svg, javascript: and https forms.
