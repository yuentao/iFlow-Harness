## Responsibility
Unit tests for transcript export redaction, unified diff conversion, Markdown, and JSON output.
## Coupled files
Covers shared export helpers and shared messages block types.
## Contract
Asserts secret redaction, old/new diff trimming, and transcript serialization across block kinds.
## Invariants
sk- shaped keys are redacted; short tokens remain; JSON output parses and preserves session metadata.