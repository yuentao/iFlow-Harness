## Responsibility
Node ESM resolve hook and `vscode` module stub for scripts importing `shared/session-state.ts`.

## Coupled files
`test/vscode-stub.ts`; mirrors its `l10n` identity translation.

## Contract
Register with `node:module` `register`; resolves the bare `vscode` specifier to this file.

## Invariants
`l10n.t` returns the message unchanged without args; replaces `{n}` placeholders with args.