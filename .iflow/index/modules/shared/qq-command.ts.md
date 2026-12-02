## Responsibility
Parses `/qq` remote-task commands into intents without executing them; builds help text and acknowledgements.

## Coupled files
Shares `/qq` command naming with `shared/qq-task.ts` summaries.

## Contract
Exports intent/error/result types plus `normalizeCommandText`, `parseQqCommand`, `buildQqHelpText`, `formatAck`.

## Invariants
Pure parser: no `vscode`, files, network, or QQ adapter. Failures return a result object, never throw.