## Responsibility
Unit tests for context-window override row parsing, validation, normalization, and formatting.
## Coupled files
Covers shared context-window-overrides helpers.
## Contract
Asserts model=value parsing, unit rejection, draft validation, and row normalization.
## Invariants
Unparseable rows are preserved verbatim; model ids are normalized and windows floored.