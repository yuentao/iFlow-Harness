## Responsibility
Helpers for checkpoint labels, list updates, and index serialization.
## Coupled files
shared/messages.js
## Contract
Exports label, upsert, prune, reanchor, serialize, parse, and retention helpers.
## Invariants
Labels cap at 30 chars; retention drops oldest checkpoints beyond maxTurns.