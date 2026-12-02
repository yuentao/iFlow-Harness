## Responsibility
M0 harness drives real iFlow CLI over ACP for handshake, session, prompt and mode/model/think probes.

## Coupled files
`dist/src/acp/client.js`; `dist/src/acp/cli-locator.js`; `dist/src/panel/wire-log.js`; `test/fixtures`.

## Contract
CLI supports `--record`, `--probe`, `--prompt`, `--credentials`; resolves credentials from file or env.

## Invariants
No tool calls allowed; permission requests denied; wire logs redact secrets; runs do not modify workspace.