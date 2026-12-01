## Responsibility
Resolves slash-command pre-exec files across global and project roots.
## Coupled files
No coupled file confirmed from excerpts.
## Contract
Exports scope/root types, root/candidate helpers, pre-exec detection, slash-name parsing, and findCommandPreexec.
## Invariants
Pre-exec marker is !{...}; command names allow alnum plus _.:-+@; lookup reports resolved, file and content.