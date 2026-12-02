# test/memory-knowledge.test.ts

## Responsibility
Tests managed knowledge block editing, workspace digest, prompts, sanitizing, source diffs, manifest parsing.

## Coupled files
Imports `src/memory/knowledge.js` and `vitest`.

## Contract
Covers block append/replace/remove, import dedupe, digest, prompts, sanitize, diffs, manifest parsing.

## Invariants
Managed markers stay singular; imports round-trip; generated markdown is cleaned and capped.