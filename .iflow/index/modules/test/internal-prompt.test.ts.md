## Responsibility
Tests ChatPanel internal prompt execution, the enhancePrompt request lifecycle and follow-up prompt parsing.

## Coupled files
prompts/system-prompt.md, prompts/system-prompt-child.md, prompts/super-agent-task.md

## Contract
Covers runInternalPrompt, enhancePrompt(requestId, text), buildFollowupPrompt, parseFollowupResponse, renderPrompt and loadPrompt.

## Invariants
enhancedPrompt messages carry requestId. parseFollowupResponse repairs malformed JSON replies.