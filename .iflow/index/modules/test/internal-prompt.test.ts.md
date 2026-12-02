## Responsibility
Tests ChatPanel internal prompt, enhance flow and follow-up prompt handling.
## Coupled files
`prompts/system-prompt.md`, `prompts/super-agent-task.md`, `prompts/system-prompt-child.md`, `AGENTS.md`
## Contract
Covers runInternalPrompt, enhancePrompt, follow-up parsing, prompt rendering and shipped templates.
## Invariants
Queued completions resolve in order; malformed follow-up JSON is repaired; hanging enhances stay isolated.