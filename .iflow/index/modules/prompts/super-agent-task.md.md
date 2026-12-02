## Responsibility
Brief template for a delegated child session; defines task, attachments, isolation, retry and execution context.

## Coupled files
No repository paths named; host supplies wave/dependency context and attachments.

## Contract
Child works only in its working directory, runs requested checks, and reports real output.

## Invariants
No destructive git in main workspace; integration only when explicitly authorized; no child-session dispatch.