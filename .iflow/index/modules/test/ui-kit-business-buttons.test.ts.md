## Responsibility
Regression test ensuring business components use kit Button instead of a native `<button>`.
## Coupled files
Reads `webview/src` components `DiffView`, `App`, `Composer`, and `MemoryCard`.
## Contract
Asserts no native button in target slices and checks kit Button props, titles, labels, and disabled state.
## Invariants
Anchors must exist; failures identify missing start/end markers; semantic copy stays intact.