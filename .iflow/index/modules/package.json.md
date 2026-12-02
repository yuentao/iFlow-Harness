## Responsibility

VS Code extension manifest for iflow-harness; declares version 3.14.1 and main bundle ./dist/extension.cjs.

## Coupled files

References localization files `package.nls.json` and `package.nls.zh-cn.json`, and bundles to `./dist/extension.cjs`.

## Contract

Declares VS Code engine ^1.90.0, activation onStartupFinished, chat participant iflow.agent, and iflow commands.

## Invariants

Package name is iflow-harness; version is 3.14.1; main entry is ./dist/extension.cjs.