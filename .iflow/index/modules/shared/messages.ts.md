## Responsibility
Shared webview/host message protocol types for blocks, session state, usage, auth, approvals and injected context, plus pure parsing helpers.

## Coupled files
Consumes `SessionModeState` and other protocol types via imports. Used by `src/` host panel and `webview/` client code.

## Contract
Exports block and session interfaces (`Block`, `SessionState`, `SessionUsageUi`, `AuthUiState`, `PendingApprovalUi`, …), `splitSystemPromptSections`, `splitReportedContextSections`, `extractCorePrompt`, `validateAuthForm`, `initialSessionState`, `emptySessionUsage`, `withoutPlanModes`, `MAX_TOOL_OUTPUT_DISPLAY_CHARS`.

## Invariants
Type-only module boundary between host and webview. `MAX_TOOL_OUTPUT_DISPLAY_CHARS` caps rendered tool output at 64 KiB.