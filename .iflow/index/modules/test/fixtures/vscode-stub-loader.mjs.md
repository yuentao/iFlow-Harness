## Responsibility
Node-side `vscode` module stand-in that also acts as an ESM resolve hook, redirecting the bare specifier "vscode" to itself and exporting `l10n`.

## Coupled files
`test/vscode-stub.ts`
`test/fixtures/probe-super-agent.mjs`

## Contract
Exports `resolve(specifier, context, nextResolve)` and `l10n.t(message, ...args)`. Register via `node:module` `register(new URL("./vscode-stub-loader.mjs", import.meta.url).href)`.

## Invariants
`l10n.t` is identity when no args; otherwise replaces `{N}` placeholders by index, leaving unknown indices literal.
