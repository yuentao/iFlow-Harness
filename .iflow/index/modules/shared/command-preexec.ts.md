## Responsibility
Resolves slash-command preexec metadata from global and project command roots.
## Coupled files
No repo-relative coupled file confirmed from outline.
## Contract
Exports commandRoots, hasCommandPreexec, parseSlashCommandName, commandFileCandidates, findCommandPreexec.
## Invariants
Preexec regex !{...}; safe command name regex; roots use home/cwd; candidates split by colon.