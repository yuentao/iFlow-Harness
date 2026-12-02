## Responsibility
Brief handed to a delegated child session: task title, description, attachments, execution context and dependency rules.

## Coupled files
`prompts/system-prompt-child.md`
`prompts/system-prompt.md`

## Contract
Placeholders `{{title}}`, `{{task}}`, `{{attachments}}`, `{{attachmentFailures}}`, `{{isolation}}`, `{{retry}}`. Host may inject a wave/dependency block below the task description.

## Invariants
Child works only inside its working directory. Destructive git commands are forbidden in the main workspace. Integration authorization covers `git merge --no-ff` and conflict resolution only. Child cannot dispatch further child sessions.