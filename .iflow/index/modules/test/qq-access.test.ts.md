## Responsibility
Tests QQ access helpers for masking open IDs and normalizing allow-list entries.

## Coupled files
Imports qq-access helpers for validation, masking, normalization, and serialization.

## Contract
Asserts fixed eight-star masking, safe empty handling, and trimmed allow-entry normalization.

## Invariants
Invalid structures return null and masked values never expose short raw IDs.