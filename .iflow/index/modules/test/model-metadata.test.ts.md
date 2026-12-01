## Responsibility
Unit tests for shared model-metadata query, prompt, parser and planning helpers.

## Coupled files
Uses the shared model-metadata module and Vitest.

## Contract
Asserts query shapes, prompt truncation, JSON extraction, price and context validation, and add-plan rules.

## Invariants
Model ID, entry and query caps are enforced. Invalid or ambiguous metadata is rejected.