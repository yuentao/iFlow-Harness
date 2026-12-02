## Responsibility
Manages super-agent spawning, permissions, retries, residue, and failure classification.

## Coupled files
Uses shared session/message types and archive-store contracts from the panel layer.

## Contract
Exports `SuperAgentManager`, spawn-policy helpers, permission types, and residue APIs.

## Invariants
Child tools are filtered by spawn policy; permission waits have a timeout.