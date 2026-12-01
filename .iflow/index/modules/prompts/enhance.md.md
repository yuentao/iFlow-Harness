## Responsibility
Defines the prompt-rewriting template that clarifies user requests without executing them.
## Coupled files
No verified coupled files.
## Contract
Rewrites {{request}} only; preserves meaning and language; outputs only the rewritten text.
## Invariants
Pure text rewrite; no tools, file reads, searches, or execution; file paths in the request stay plain text.