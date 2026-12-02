## Responsibility
Tests `classifyErrorAdvice` bucket classification and the settings tab each bucket opens.

## Coupled files
`shared/error-advice.ts`

## Contract
Asserts cli→runtime, auth→api, model→api, network (no tab), rateLimit above model, overflow, and `null` for unrecognized messages.

## Invariants
Never returns a wrong guess; empty string yields `null`. rateLimit and overflow rank above generic buckets.
