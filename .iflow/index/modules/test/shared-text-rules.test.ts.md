## Responsibility
Regression-tests shared text normalization, fences, URLs, redaction, error classification, and memory formatting.
## Coupled files
Imports shared memory/url/redact/export/json/error modules, src memory/extract/files/backup/service, acp helpers, vitest.
## Contract
Covers 3+ backtick/tilde fences, fact normalization, URL joining, secret redaction, error advice, and memory backups.
## Invariants
Fence closers must match marker length; canonical fact forms converge; backup failure has a test seam.