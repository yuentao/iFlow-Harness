# iFlow project map

## shared/provider-presets.ts
Onboarding presets for OpenAI-compatible endpoints. Pure data shared by host and webview.

## shared/qq-access.ts
QQ allow-list and OpenID helpers. Covers ID validation, masking and allow-entry normalization.

## shared/qq-command.ts
Parses `/qq` chat commands into intents. Handles mention stripping and text normalization.

## shared/qq-lease.ts
Cross-process active-bot lease for the QQ bridge. Provides TTL, heartbeat and owner election.

## shared/qq-task.ts
QQ task records and factory. Exposes task types, idempotency keys and super-session lookup.

## shared/queue.ts
Pure helpers over the pending prompt queue. Covers enqueue, remove, move, peek, shift and clear.

## shared/reasoning-salvage.ts
Salvages model output by stripping thinking blocks. Extracts the last balanced JSON container.

## shared/redact.ts
Shared credential-shaped redaction. Used by transcript export and the ACP wire log.

## shared/restore-machine.ts
Pure session-restore state machine. Maps state and event to the next action with no side effects.

## shared/session-nav.ts
Session cycling for the Alt+← / Alt+→ shortcuts. Skips archived sessions and wraps at the ends.

## shared/session-state.ts
Session transcript state helpers. Covers block ids, text appending, token counting and cost estimates.

## shared/skill-scan.ts
Skill discovery primitives. Resolves skill roots and parses skill frontmatter.

## shared/skills.ts
Skill invocation surface. Re-exports scan helpers and builds the injected skill prompt.

## shared/super-agent-guard.ts
Child shell command classifier for super agents. Denies installs, deletes, links and destructive git.

## shared/super-agent.ts
Super-agent session model. Holds concurrency, attempt and worktree limits plus isolation and integration types.

## shared/super-board.ts
Board aggregation over super sessions. Produces counts, waves, groups, diagnostics and usage.