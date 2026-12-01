## Responsibility
Regression tests for shared text rules: fences, fact normalization, URL helpers, redaction, error advice.

## Coupled files
Exercises shared memory/url/provider/redact/export/json/error modules plus src memory and ACP helpers.

## Contract
Mocks backup failure; uses temp dirs; asserts canonical parsing, redaction, and error classification.

## Invariants
Fence closers must match marker length; managed facts stay canonical; backup failure is reported.