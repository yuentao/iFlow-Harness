# Project index
- `src/panel/panel-routes.ts` — table-driven Webview→Host route map. Guards all `WebviewToHost` types.
- `src/panel/panel.ts` — panel host orchestration; imports ACP and settings services. Outline truncated.
- `src/panel/qq-host.ts` — QQ host module for task projection, leases, settings sync, and adapter wiring. Outline truncated.
- `src/panel/qqbot-host.ts` — QQ Bot host adapter for managed status and QR login messages. Outline truncated.
- `src/panel/session-persistence.ts` — session persistence service for transcripts, summaries, and write-failure tracking. Outline truncated.
- `src/panel/session-restore.ts` — session restore service for persisted sessions, checkpoints, and restore state. Outline truncated.
- `src/panel/settings-write-service.ts` — panel-owned `iflow.*` settings writes and pending-write stash.
- `src/panel/snapshot-builder.ts` — pure builder for WebView snapshot and blockPatch messages.