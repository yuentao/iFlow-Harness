## Responsibility
In-memory stand-in for the `vscode` module used by unit tests: workspace, window, commands, languages, env, l10n.

## Coupled files
Used by tests under `test/`; mirrors the API consumed by `src/`.

## Contract
Exports `workspace`, `window`, `commands`, `languages`, `env`, `l10n`, `Uri`, `Disposable`, `ThemeColor`, `LogOutputChannel`, `StatusBarItem`, `FileSystemWatcher`, `CancellationTokenSource`, enums and helpers.

## Invariants
Config helpers: `setConfigScopeValues`, `setConfigOverrides`, `enableConfigUpdateRecording`, `getConfigUpdates`, `setUnregisteredConfigKeys`, `setWorkspaceFolders`. Reset helpers clear state between tests.