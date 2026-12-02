## Responsibility
Host-side read/write and broadcast for the `iflow.contextWindowOverrides` structured setting.

## Coupled files
Imports vscode, shared/context-window.js, shared/context-window-overrides.js, and shared/messages.js.

## Contract
Exports ContextWindowOverridesHost, postContextWindowOverrides, saveContextWindowOverrides.

## Invariants
Writes reuse host.writeUserSetting; builtin lookup uses resolveContextWindowWithSource with empty overrides.