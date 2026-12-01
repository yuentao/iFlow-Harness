## Responsibility
Tests unified init card placement in message flow and /init bubble hiding.

## Coupled files
webview/src/components/MessageList, shared/messages, test/helpers/store-mock.ts.

## Contract
Mocks store via createStoreMock; posts initIndexProgress; asserts card near init round and no empty .cv-block.

## Invariants
Normal mode hides /init bubble; focusMode keeps bubble; card replaces anchor; scroll container used.