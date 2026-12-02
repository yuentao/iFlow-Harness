## Responsibility
Webview HTML entry for iFlow Harness; mounts React root and loads module script `/src/main.tsx`.

## Coupled files
No imports; loads `/src/main.tsx`; uses `#root` mount point.

## Contract
Sets Chinese lang, title, empty favicon, aurora background, and `#root` div.

## Invariants
Single module script entry; no inline application code beyond background markup.