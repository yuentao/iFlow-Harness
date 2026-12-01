## Responsibility
jsdom tests for webview host-message-bus subscriber isolation and unsubscribe.

## Coupled files
webview/src/host-message-bus, shared/messages.

## Contract
Resets modules per case; collects disposers; asserts throwing subscriber does not block next; logs console.error.

## Invariants
Module-level subscriber map and single window listener; afterEach disposes; console.error spied.