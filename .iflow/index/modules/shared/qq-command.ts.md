## Responsibility
Parses /qq commands into intents and typed errors.
## Coupled files
No coupled file path confirmed in the provided excerpt.
## Contract
Exports parseQqCommand plus QqCommandIntent, QqCommandErrorCode, and QqCommandParseResult.
## Invariants
Normalizes CRLF, strips a leading @mention, and rejects non-/qq text with a fixed message.