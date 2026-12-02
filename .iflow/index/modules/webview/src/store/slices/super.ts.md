## Responsibility
Super toplevel transcript/residue/profile-model state and actions for child sessions.
## Coupled files
Types from `shared/messages`; uses `webview/src/store/runtime.ts`, `webview/src/i18n`, and `webview/src/store/types.ts`.
## Contract
Exports `SuperSlice` and `createSuperSlice`; provides child transcripts, residue confirm/list actions, profile model requests.
## Invariants
Child transcripts use separate `superTranscript` channel. Request ids pair replies; residue confirm clears before send.