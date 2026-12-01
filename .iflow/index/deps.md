# Dependencies

- shared/provider-presets.ts -> shared/url.ts — import — shared/provider-presets.ts (imports normalizeBaseUrl from ./url.js)
- shared/qq-task.ts -> shared/messages.ts — import type — shared/qq-task.ts (imports Block, QqTaskUi, TurnChangeUi from ./messages.js)
- shared/qq-task.ts -> shared/super-agent.ts — import type — shared/qq-task.ts (imports SuperIntegration from ./super-agent.js)
- shared/queue.ts -> shared/messages.ts — import type — shared/queue.ts (imports QueuedPromptUi from ./messages.js)
- shared/session-state.ts -> prompts/index.ts — import — shared/session-state.ts (imports EFFICIENCY_STEADY_PROMPT, EFFICIENCY_TURBO_PROMPT)
- shared/session-state.ts -> shared/context-window.ts — import — shared/session-state.ts (imports estimateCost from ./context-window.js)
- shared/session-state.ts -> shared/super-agent.ts — import — shared/session-state.ts (imports parseSuperDelegationPayload, SuperDirectiveAction)
- shared/session-state.ts -> shared/super-tool-call.ts — import — shared/session-state.ts (imports classifySuperToolName, resolveSuperToolCallKind)
- shared/skills.ts -> shared/skill-scan.ts — re-export — shared/skills.ts (re-exports SKILL_COMMAND, parseSkillInvocation, SkillInvocation)
- shared/super-agent.ts -> shared/super-status.ts — import — shared/super-agent.ts (imports isTerminalSuperStatus, SuperStatus)
- shared/super-agent.ts -> src/acp/protocol.ts — import type — shared/super-agent.ts (imports UserQuestion from ../src/acp/protocol.js)
- shared/super-board.ts -> shared/super-agent.ts — import — shared/super-board.ts (imports SuperSessionUi, sumSuperUsage, summarizeSuperSessions)
