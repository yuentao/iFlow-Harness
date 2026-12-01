## Responsibility
Node-side 'vscode' stub and ESM resolve hook so the dist/src/panel/super-agent.js chain loads under plain Node.

## Coupled files
Imports node:module; mirrors test/vscode-stub.ts l10n alias used by vitest.

## Contract
resolve maps bare 'vscode' to this file with shortCircuit; exports l10n.t with {0} index substitution.

## Invariants
Translation is identity (source language Chinese). Register via node:module register with this file URL.