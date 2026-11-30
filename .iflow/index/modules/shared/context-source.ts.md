## Responsibility
Formats context references, folder listings, diagnostics, and terminal reports for the UI.
## Coupled files
ContextRefUi type import.
## Contract
Exports char limits, truncate/fence, section formatting, folder listing, diagnostics and terminal reports.
## Invariants
Default context limit 32_000; folder listing capped at 200; fenced sections avoid backtick collisions.