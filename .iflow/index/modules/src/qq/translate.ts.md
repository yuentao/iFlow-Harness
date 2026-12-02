## Responsibility
Defines the injectable translation port for the QQ pure-logic layer with a zero-vscode default implementation.

## Coupled files
No repo-relative dependency edges in the provided outline.

## Contract
Exports type `QqTranslate` as `(message, ...args) => string` and `identityTranslate`, which keeps the Chinese source text and substitutes `{0}` / `{1}` placeholders.

## Invariants
Default implementation is identity translation; only positional placeholder replacement occurs. Remote QQ replies are deliberately not routed through this port.