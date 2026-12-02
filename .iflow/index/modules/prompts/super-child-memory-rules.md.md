## Responsibility
Child-session discipline sheet covering scope, isolation, safety, protocol injection, verification and submission.

## Coupled files
Replaces project-level agent instructions for a child session; no file paths named.

## Contract
Child reads/writes only its worktree, commits on its branch, and reports changes and verification commands.

## Invariants
No main-workspace writes, destructive git, branch switching, pushing, or stdout diagnostics; secrets stay secure.