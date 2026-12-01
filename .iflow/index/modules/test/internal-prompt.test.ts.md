## Responsibility
Tests internal prompt enhancement, follow-up parse/merge, shipped templates.

## Coupled files
`prompts/system-prompt.md`, `prompts/system-prompt-child.md`, `prompts/super-agent-task.md`

## Contract
Mocks completions for enhancePrompt, buildFollowupPrompt, parseFollowupResponse, renderPrompt.

## Invariants
Enhanced prompt posted with requestId; merges accept/reject; templates load.