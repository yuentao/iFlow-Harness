## Responsibility
Prompt template that instructs the model to compile model metadata (context window, prices, thinking support) from numbered sources into one JSON object.

## Coupled files
`prompts/system-prompt.md`
`prompts/super-agent-task.md`

## Contract
Placeholders `{{maxEntries}}`, `{{ids}}`, `{{sources}}`. Output is a single JSON object with key `models`; each item carries `name`, optional `contextWindow`, `inputPrice`, `outputPrice`, `supportsThinking`, and required `source`.

## Invariants
Facts may come only from `[SOURCES]`. Never convert currencies. Never guess a number. `name` must be copied verbatim from the API profile id list. One entry per model maximum.