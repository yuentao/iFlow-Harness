## Responsibility
Static node tests assert business components use UI-kit Button instead of native button.

## Coupled files
webview/src/components/DiffView.tsx, webview/src/App.tsx, webview/src/components/Composer.tsx

## Contract
Slices source between anchors; checks DiffView, App banner, Composer chips, MemoryCard facts use Button variants.

## Invariants
Native button absent in targeted blocks; copy/detail/settings semantics and accessible names retained.