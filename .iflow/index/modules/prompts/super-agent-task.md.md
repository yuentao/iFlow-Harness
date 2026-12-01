## Responsibility
Brief template for a delegated child session with its own CLI process and working directory.
## Coupled files
Companion to prompts/system-prompt-child.md.
## Contract
Injects title, task, attachments, isolation, retry, and an optional host wave/dependency block.
## Invariants
Child works only in its working directory; destructive git commands require explicit integration authorization.