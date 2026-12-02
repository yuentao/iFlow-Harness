## Responsibility
Owns the status-bar item and renders SessionState text, tooltip and background.
## Coupled files
- shared/messages.ts
## Contract
Exports StatusPresenter with `statusBar`, `show()`, `update(state)`, and tooltip rendering.
## Invariants
Creates one right-aligned `iflow.openPanel` item; dedups identical text/tooltip; routes strings through `vscode.l10n.t`.