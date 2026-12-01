## Responsibility
DOM tests for the onboarding wizard auth and model setup flow.

## Coupled files
Uses React DOM, jsdom, OnboardingWizard, shared messages and mocked store and i18n.

## Contract
Verifies preset connection, auth save messages, model search and host setting updates.

## Invariants
Wizard actions dispatch expected store messages. UI stays driven by auth state.