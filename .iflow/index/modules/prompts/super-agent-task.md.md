## Responsibility
Defines the brief for a delegated child session executing one independent task.
## Coupled files
No coupled files confirmed from the provided outline.
## Contract
Provides task title, description, attachments, attachment failures, isolation, retry, and wave/dependency context.
## Invariants
Work only inside the working directory; upstream tasks complete before start; blocked tasks are not run.