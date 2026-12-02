## Responsibility
Zero-vscode translation port: the identity default keeps Chinese source text and substitutes `{0}`/`{1}` arguments.

## Coupled files
Doc comment states the host injects a `vscode.l10n.t` wrapper; no sibling import paths appear in the outline.

## Contract
Exports type `QqTranslate` and constant `identityTranslate`; remote QQ receipts deliberately bypass this port.

## Invariants
`identityTranslate` changes only `{n}` placeholders; the module performs no I/O and has no vscode dependency.