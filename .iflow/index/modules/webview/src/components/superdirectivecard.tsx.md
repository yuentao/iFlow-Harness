## Responsibility
Renders directive, actions, and Super tool-call cards in the transcript.

## Coupled files
- webview/src/components/SuperDelegationFly.tsx

## Contract
Exports SuperToolCallCard, SuperActionsToolCallCard, SuperDirectiveCard, AssistantText, ThoughtText.

## Invariants
Task preview truncates at 200 chars and 3 blocks. Payload parsing falls back to host data. Raw args can be copied.