## Responsibility
Handles Super Agent child transcripts, residue cleanup and profile-model host messages.

## Coupled files
shared/messages; webview/src/store/handlers/context.ts.

## Contract
Exports handleSuperMessage. Handles superTranscript, superResidueConfirm, superResidueList, superProfileModels.

## Invariants
Missed patches request full transcript. Stale replies are ignored but claimed. Transcripts are sanitized and capped.