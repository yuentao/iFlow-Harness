## Responsibility
Child-session task brief prompt.

## Coupled files
prompts/index.ts, prompts/system-prompt-child.md

## Contract
Renders {{title}}, {{task}}, {{attachments}}, {{attachmentFailures}}, {{isolation}}, {{retry}}.

## Invariants
Child works only in working directory; no destructive git commands.