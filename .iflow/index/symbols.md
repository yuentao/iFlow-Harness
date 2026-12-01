`FactMeta` — interface — `interface FactMeta` — `src/memory/maintenance-meta.ts`
`MAINTENANCE_DIR` — const — `export const MAINTENANCE_DIR` — `src/memory/maintenance-meta.ts`
`MAINTENANCE_META_FILE` — const — `export const MAINTENANCE_META_FILE` — `src/memory/maintenance-meta.ts`
`MemoryMaintenanceMeta` — interface — `interface MemoryMaintenanceMeta` — `src/memory/maintenance-meta.ts`
`emptyMeta` — function — `emptyMeta(): MemoryMaintenanceMeta` — `src/memory/maintenance-meta.ts`
`factFingerprint` — function — `factFingerprint(text: string): string` — `src/memory/maintenance-meta.ts`
`loadMeta` — function — `loadMeta(home: string): Promise<MemoryMaintenanceMeta>` — `src/memory/maintenance-meta.ts`
`maintenanceDir` — function — `maintenanceDir(home: string): string` — `src/memory/maintenance-meta.ts`
`maintenanceMetaPath` — function — `maintenanceMetaPath(home: string): string` — `src/memory/maintenance-meta.ts`
`pruneMeta` — function — `pruneMeta(...)` — `src/memory/maintenance-meta.ts`
`saveMeta` — function — `saveMeta(home: string, meta: MemoryMaintenanceMeta): Promise<void>` — `src/memory/maintenance-meta.ts`
`touchFact` — function — `touchFact(...)` — `src/memory/maintenance-meta.ts`
`DEFAULT_TICK_MINUTES` — const — `export const DEFAULT_TICK_MINUTES` — `src/memory/maintenance-scheduler.ts`
`DEFAULT_TOTAL_TOKEN_BUDGET` — const — `export const DEFAULT_TOTAL_TOKEN_BUDGET` — `src/memory/maintenance-scheduler.ts`
`MAX_CONSECUTIVE_FAILURES` — const — `export const MAX_CONSECUTIVE_FAILURES` — `src/memory/maintenance-scheduler.ts`
`MIN_CAPACITY_COOLDOWN_MS` — const — `export const MIN_CAPACITY_COOLDOWN_MS` — `src/memory/maintenance-scheduler.ts`
`MaintenanceScheduler` — class — `export class MaintenanceScheduler` — `src/memory/maintenance-scheduler.ts`
`MaintenanceSchedulerOptions` — interface — `interface MaintenanceSchedulerOptions` — `src/memory/maintenance-scheduler.ts`
`SchedulerState` — interface — `interface SchedulerState` — `src/memory/maintenance-scheduler.ts`
`capacityCooldownMs` — function — `capacityCooldownMs(intervalDays: number): number` — `src/memory/maintenance-scheduler.ts`
`loadState` — function — `loadState(statePath: string): Promise<SchedulerState>` — `src/memory/maintenance-scheduler.ts`
`saveState` — function — `saveState(statePath: string, state: SchedulerState): Promise<void>` — `src/memory/maintenance-scheduler.ts`
`DEFAULT_GLOBAL_BUDGET_TOKENS` — const — `export const DEFAULT_GLOBAL_BUDGET_TOKENS` — `src/memory/maintenance.ts`
`DEFAULT_PROJECT_BUDGET_TOKENS` — const — `export const DEFAULT_PROJECT_BUDGET_TOKENS` — `src/memory/maintenance.ts`
`MAINTENANCE_EVENTS_FILE` — const — `export const MAINTENANCE_EVENTS_FILE` — `src/memory/maintenance.ts`
`MaintenanceBudgets` — interface — `interface MaintenanceBudgets` — `src/memory/maintenance.ts`
`MaintenanceConflictError` — class — `export class MaintenanceConflictError` — `src/memory/maintenance.ts`
`MaintenanceDeps` — interface — `interface MaintenanceDeps` — `src/memory/maintenance.ts`
`MaintenanceFileContent` — interface — `interface MaintenanceFileContent` — `src/memory/maintenance.ts`
`MaintenanceFileRef` — interface — `interface MaintenanceFileRef` — `src/memory/maintenance.ts`
`MaintenanceFileReport` — interface — `interface MaintenanceFileReport` — `src/memory/maintenance.ts`
`MaintenanceFileStatus` — type — `type MaintenanceFileStatus` — `src/memory/maintenance.ts`
`MaintenanceL2State` — type — `type MaintenanceL2State` — `src/memory/maintenance.ts`
`MaintenanceLogLevel` — type — `type MaintenanceLogLevel` — `src/memory/maintenance.ts`
`MaintenanceRejectedMerge` — interface — `interface MaintenanceRejectedMerge` — `src/memory/maintenance.ts`
`MaintenanceReport` — interface — `interface MaintenanceReport` — `src/memory/maintenance.ts`
`runMaintenance` — function — `runMaintenance(...)` — `src/memory/maintenance.ts`
`ArchiveFactsResult` — interface — `interface ArchiveFactsResult` — `src/memory/service.ts`
`MemoryConflictError` — class — `export class MemoryConflictError` — `src/memory/service.ts`
`MemoryServiceOptions` — interface — `interface MemoryServiceOptions` — `src/memory/service.ts`
`MemoryWriteResult` — interface — `interface MemoryWriteResult` — `src/memory/service.ts`
`RewriteFactsResult` — interface — `interface RewriteFactsResult` — `src/memory/service.ts`
`ATTACHMENT_TMP_MAX_AGE_MS` — const — `export const ATTACHMENT_TMP_MAX_AGE_MS` — `src/panel/attachments.ts`
`ATTACHMENT_TMP_ROOT` — const — `export const ATTACHMENT_TMP_ROOT` — `src/panel/attachments.ts`
`attachmentSessionDir` — function — `attachmentSessionDir(sessionId: string): string` — `src/panel/attachments.ts`
`base64DecodedByteLength` — function — `base64DecodedByteLength(base64: string): number` — `src/panel/attachments.ts`
`sweepStaleAttachmentDirs` — function — `sweepStaleAttachmentDirs(options?): Promise<void>` — `src/panel/attachments.ts`
`CheckpointService` — class — `export class CheckpointService` — `src/panel/checkpoint-service.ts`
`CheckpointServiceDeps` — interface — `interface CheckpointServiceDeps` — `src/panel/checkpoint-service.ts`
`CheckpointLog` — interface — `interface CheckpointLog` — `src/panel/checkpoints.ts`
`CheckpointManager` — class — `export class CheckpointManager` — `src/panel/checkpoints.ts`
`ContextWindowOverridesHost` — interface — `interface ContextWindowOverridesHost` — `src/panel/context-window-overrides.ts`
`postContextWindowOverrides` — function — `postContextWindowOverrides(host): void` — `src/panel/context-window-overrides.ts`
`saveContextWindowOverrides` — function — `saveContextWindowOverrides(...)` — `src/panel/context-window-overrides.ts`
`WEBVIEW_ROUTES` — const — `export const WEBVIEW_ROUTES` — `src/panel/panel-routes.ts`
`WEBVIEW_ROUTE_TYPES` — const — `export const WEBVIEW_ROUTE_TYPES` — `src/panel/panel-routes.ts`
`WebviewRouteCtx` — interface — `interface WebviewRouteCtx` — `src/panel/panel-routes.ts`
`WebviewRouteHandler` — type — `type WebviewRouteHandler` — `src/panel/panel-routes.ts`
`assertAllWebviewTypesRouted` — const — `export const assertAllWebviewTypesRouted` — `src/panel/panel-routes.ts`
`QQ_TASK_PROJECTION_LIMIT` — const — `export const QQ_TASK_PROJECTION_LIMIT` — `src/panel/qq-host.ts`
`ManagedStatusMessage` — type — `type ManagedStatusMessage` — `src/panel/qqbot-host.ts`
`QQBOT_APP_ID_SECRET_KEY` — const — `export const QQBOT_APP_ID_SECRET_KEY` — `src/panel/qqbot-host.ts`
`QrLoginMessage` — type — `type QrLoginMessage` — `src/panel/qqbot-host.ts`
`buildClearedQrMessage` — function — `buildClearedQrMessage(now: number): QrLoginMessage` — `src/panel/qqbot-host.ts`
`buildConfirmedQrMessage` — function — `buildConfirmedQrMessage(): QrLoginMessage` — `src/panel/qqbot-host.ts`
`toManagedStatusMessage` — function — `toManagedStatusMessage(...)` — `src/panel/qqbot-host.ts`
`PersistedTranscript` — interface — `interface PersistedTranscript` — `src/panel/session-persistence.ts`
`SessionPersistenceDeps` — interface — `interface SessionPersistenceDeps` — `src/panel/session-persistence.ts`
`SessionPersistenceService` — class — `export class SessionPersistenceService` — `src/panel/session-persistence.ts`
`TRANSCRIPT_WRITE_FAILURE_CAP` — const — `export const TRANSCRIPT_WRITE_FAILURE_CAP` — `src/panel/session-persistence.ts`
`TRANSCRIPT_WRITE_FAILURE_TTL_MS` — const — `export const TRANSCRIPT_WRITE_FAILURE_TTL_MS` — `src/panel/session-persistence.ts`
`TranscriptWriteFailureSink` — interface — `interface TranscriptWriteFailureSink` — `src/panel/session-persistence.ts`
`TranscriptWriteFailureTracker` — class — `export class TranscriptWriteFailureTracker` — `src/panel/session-persistence.ts`
`RestoreOutcome` — type — `type RestoreOutcome` — `src/panel/session-restore.ts`
`SessionRestoreDeps` — interface — `interface SessionRestoreDeps` — `src/panel/session-restore.ts`
`SessionRestoreService` — class — `export class SessionRestoreService` — `src/panel/session-restore.ts`
`SettingsWriteService` — class — `export class SettingsWriteService` — `src/panel/settings-write-service.ts`
`SettingsWriteServiceDeps` — interface — `interface SettingsWriteServiceDeps` — `src/panel/settings-write-service.ts`
`SnapshotBuilderInput` — interface — `interface SnapshotBuilderInput` — `src/panel/snapshot-builder.ts`
`SnapshotBuilderResult` — interface — `interface SnapshotBuilderResult` — `src/panel/snapshot-builder.ts`
`buildSnapshotMessage` — function — `buildSnapshotMessage(input: SnapshotBuilderInput): SnapshotBuilderResult` — `src/panel/snapshot-builder.ts`