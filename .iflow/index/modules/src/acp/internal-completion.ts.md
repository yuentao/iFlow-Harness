## Responsibility
Factory for internal text completions; walks thinking-disable shapes and latches the winner per endpoint/model.
## Coupled files
src/acp/complete.ts, src/acp/models-query.ts.
## Contract
Exports createInternalCompletion, InternalCompletion, InternalCompletionOptions.
## Invariants
Winning thinking shape latches process-wide by normalized baseUrl and model.