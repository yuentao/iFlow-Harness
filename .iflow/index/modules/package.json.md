## Responsibility
VS Code extension manifest for `iflow-harness` version 3.14.0.
## Coupled files
`media/iflow-title.svg` command icon. `package.nls.json` and `package.nls.zh-cn.json` localize strings.
## Contract
Main entry `./dist/extension.cjs`; activation `onStartupFinished`; VS Code engine `^1.90.0`.
## Invariants
Contributes `iflow.agent` chat participant and `iflow.*` commands.