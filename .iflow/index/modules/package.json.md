## Responsibility
VS Code extension manifest for iflow-harness 3.13.0, defining commands, configuration and chat participant.

## Coupled files
package.nls.json, package.nls.zh-cn.json and media/iflow-title.svg are referenced by manifest fields.

## Contract
main ./dist/extension.cjs; activation onStartupFinished; engines.vscode ^1.90.0; commands include iflow.openPanel.

## Invariants
Keep manifest version 3.13.0 and %key% localization placeholders aligned with package.nls files.