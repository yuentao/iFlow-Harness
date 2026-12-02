## Responsibility
VS Code extension manifest for `iflow-harness` 3.14.0: contributes chat participant, commands, configuration, activation.

## Coupled files
`package-lock.json`, `package.nls.json`, `package.nls.zh-cn.json`, `esbuild.mjs`, `media/icon.png`, `media/iflow.svg`

## Contract
Entry `./dist/extension.cjs`, l10n at `./l10n`, engines vscode ^1.90.0, activation `onStartupFinished`. Localized strings use `%key%` placeholders resolved from nls files.

## Invariants
`type` is `module`. Version must match `package-lock.json`. Every `%key%` must exist in both nls files.