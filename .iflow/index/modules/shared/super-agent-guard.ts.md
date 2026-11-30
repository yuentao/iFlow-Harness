## Responsibility
Child shell command guard classifying install, delete, link, git, and wrapper commands.
## Coupled files
No imports confirmed in outline.
## Contract
Exports child shell guard context/decision/severity/result types and classifyChildShellCommand.
## Invariants
Decisions are allow or deny; install, delete, link, and git patterns raise tool or session severity.