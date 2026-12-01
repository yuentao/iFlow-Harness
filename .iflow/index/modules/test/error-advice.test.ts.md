## Responsibility
Unit tests for classifyErrorAdvice error-to-settings guidance.
## Coupled files
Covers the shared error-advice classifier.
## Contract
Feeds CLI, auth, model, network, overflow, and rate-limit messages; asserts kind and settings tab.
## Invariants
rateLimit and overflow rank above generic buckets; unrecognized messages return null.