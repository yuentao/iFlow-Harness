## Responsibility

Renders chat transcript blocks, tool cards, sub-agent cards, and streaming notices.

## Coupled files

Bounded outline omits import paths; uses `useChat` and shared block and tool message types.

## Contract

Exports `BlockView`, `pickStreamingNotice`, `BlockChrome`, and `MessageList`.

## Invariants

Tool output display is capped; copy feedback lasts 2s; sub-agent steps show four before expansion.