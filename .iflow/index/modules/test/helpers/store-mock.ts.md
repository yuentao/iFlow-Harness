## Responsibility
Shared webview store mock factory for tests.

## Coupled files
test/init-index-card-in-flow.test.tsx consumes it.

## Contract
Exports createStoreMock, DEFAULT_HOST_SETTINGS, StoreMock, StoreMockState; overrides deep-merge hostSettings/state.

## Invariants
Actions default to vi.fn; views mirror real store first frame; typecheck catches ChatStore drift.