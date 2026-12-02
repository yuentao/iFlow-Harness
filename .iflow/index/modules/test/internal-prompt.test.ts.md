## Responsibility
Tests internal prompt flows in ChatPanel: enhance, followup parsing, templates and prompt assembly.

## Coupled files
- `prompts/system-prompt.md`
- `prompts/system-prompt-child.md`
- `prompts/super-agent-task.md`

## Contract
Mocks vscode completion via `vi.hoisted`. Drives `enhancePrompt`, `runInternalPrompt`, `buildFollowupPrompt`, `parseFollowupResponse` and `renderPrompt`. Asserts posted messages and log lines.

## Invariants
Shipped prompt templates must satisfy the assertions. Hanging enhances are released explicitly. Rejected merges are surfaced without dangling state.