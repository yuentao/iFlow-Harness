## Responsibility
Implements Node QQBot transport: HTTP POST, token diagnostics, WebSocket connect wrapper and multipart upload poster.

## Coupled files
Imports `node:http`, `node:https`, `ws` and `./adapter.js` types.

## Contract
Exports `createNodeQqBotTransport`, `createNodeQqBotMultipartPoster`, `QqBotHttpError` and dependency interfaces.

## Invariants
HTTP responses are size-limited; pending frames are capped; token endpoint failures use diagnostic body parsing.