# test/vscode-stub.ts

## Responsibility
In-memory `vscode` API stub used by tests: l10n, Disposable, Uri, workspace, window, commands, languages and env fakes.

## Coupled files
No import edges listed in the outline; the file is a standalone stub module.

## Contract
Exports config scope values, overrides, update recording, unregistered keys, workspace folders, terminals and diagnostic helpers.

## Invariants
Config keys are normalised to an `iflow.` prefix; recorded updates, terminals and workspace folder stubs are resettable.