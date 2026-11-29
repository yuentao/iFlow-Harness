/**
 * Session-restore state machine — pure, zero VSCode / host dependencies.
 *
 * The restore chain in `src/panel/session-restore.ts` used to be an implicit
 * sequence of awaits with four hand-written abort checks (CP1–CP4). This module
 * makes that chain explicit without performing any side effect: `step` only
 * maps (state, event) → (state, next action). The host reads `next`, performs
 * the I/O in the same order as before, and reports the next event.
 *
 * Phases (in-flight operation):
 *   idle → preparing → probing (newSession) → loading (loadSession) →
 *   rebuilding (transcript) → indexing (checkpoint) → committing (store
 *   writes) → settled
 *
 * Abort discipline (behavior-preserving):
 *   Only CP1–CP4 (the four `*_OK` events) can abandon a restore. An
 *   `ABORT_REQUEST` is remembered while `preparing` / `probing` / `loading` /
 *   `rebuilding` / `indexing`, and the checkpoint reducer turns it into
 *   `Abandoned`. After CP4 (`INDEX_OK` → `committing`) an abort request is
 *   ignored: the store has already been written and there is no rollback.
 *
 * Out of scope (阶段 3 of the extraction): settle timeout, dispose probes and
 * panel-field deletions. `DISPOSE` is represented here as a terminal event
 * so the pure machine is complete, but the host's `isDisposed()` checkpoints
 * are unchanged.
 */

/** Phase of an in-flight restore. Terminal phases are sticky. */
export type RestorePhase =
  | "idle"
  | "preparing"
  | "probing"
  | "loading"
  | "rebuilding"
  | "indexing"
  | "committing"
  | "settled"
  | "failed"
  | "abandoned"
  | "disposed";

/** Side-effect-free instruction for the host; the host decides how to run it. */
export type RestoreNext =
  | "prepare"
  | "probe"
  | "load"
  | "rebuild"
  | "index"
  | "commit"
  | "done"
  | "abandon"
  | "fail"
  | "stop";

/**
 * `PREPARE_DONE` is the synchronous setup → probe handoff; the other events
 * are the externally meaningful ones. `*_OK` doubles as a checkpoint:
 * the reducer decides there whether a pending abort wins.
 */
export type RestoreEvent =
  | { readonly type: "RESTORE_REQUEST" }
  | { readonly type: "PREPARE_DONE" }
  | { readonly type: "ABORT_REQUEST" }
  | { readonly type: "PROBE_OK" }
  | { readonly type: "LOAD_OK" }
  | { readonly type: "TRANSCRIPT_OK" }
  | { readonly type: "INDEX_OK" }
  | { readonly type: "COMMIT_DONE" }
  | { readonly type: "FAIL" }
  | { readonly type: "DISPOSE" };

export interface RestoreMachineState {
  readonly phase: RestorePhase;
  /** An abort request that has not yet met a checkpoint. */
  readonly abortRequested: boolean;
}

export interface RestoreStep {
  readonly state: RestoreMachineState;
  readonly next: RestoreNext;
}

export function createRestoreMachine(): RestoreMachineState {
  return { phase: "idle", abortRequested: false };
}

const ABORTABLE_PHASES: ReadonlySet<RestorePhase> = new Set<RestorePhase>([
  "preparing",
  "probing",
  "loading",
  "rebuilding",
  "indexing",
]);

const TERMINAL_PHASES: ReadonlySet<RestorePhase> = new Set<RestorePhase>([
  "settled",
  "failed",
  "abandoned",
  "disposed",
]);

function noop(state: RestoreMachineState): RestoreStep {
  return { state, next: "stop" };
}

function halt(phase: RestorePhase, next: RestoreNext): RestoreStep {
  return { state: { phase, abortRequested: false }, next };
}

/**
 * Pure reducer. Illegal transitions are no-ops (`next: "stop"`) — they never
 * move the machine and never fabricate a side effect for the host.
 */
export function step(state: RestoreMachineState, event: RestoreEvent): RestoreStep {
  if (event.type === "DISPOSE") {
    return state.phase === "disposed" ? noop(state) : halt("disposed", "stop");
  }
  if (state.phase === "disposed") return noop(state);

  switch (event.type) {
    case "RESTORE_REQUEST":
      if (state.phase !== "idle") return noop(state);
      return { state: { phase: "preparing", abortRequested: false }, next: "prepare" };

    case "ABORT_REQUEST":
      if (!ABORTABLE_PHASES.has(state.phase)) return noop(state);
      return { state: { phase: state.phase, abortRequested: true }, next: "stop" };

    case "PREPARE_DONE":
      if (state.phase !== "preparing") return noop(state);
      return {
        state: { phase: "probing", abortRequested: state.abortRequested },
        next: "probe",
      };

    case "PROBE_OK":
      if (state.phase !== "probing") return noop(state);
      // CP1 — last point before loadSession; still nothing committed.
      return state.abortRequested
        ? halt("abandoned", "abandon")
        : { state: { phase: "loading", abortRequested: false }, next: "load" };

    case "LOAD_OK":
      if (state.phase !== "loading") return noop(state);
      // CP2 — transcript has not been read yet.
      return state.abortRequested
        ? halt("abandoned", "abandon")
        : { state: { phase: "rebuilding", abortRequested: false }, next: "rebuild" };

    case "TRANSCRIPT_OK":
      if (state.phase !== "rebuilding") return noop(state);
      // CP3 — transcript rebuilt, checkpoint index not loaded yet.
      return state.abortRequested
        ? halt("abandoned", "abandon")
        : { state: { phase: "indexing", abortRequested: false }, next: "index" };

    case "INDEX_OK":
      if (state.phase !== "indexing") return noop(state);
      // CP4 — the FINAL abandonable point; beyond this the host commits to
      // the store and an abort request at `committing` is a no-op.
      return state.abortRequested
        ? halt("abandoned", "abandon")
        : { state: { phase: "committing", abortRequested: false }, next: "commit" };

    case "COMMIT_DONE":
      if (state.phase !== "committing") return noop(state);
      return { state: { phase: "settled", abortRequested: false }, next: "done" };

    case "FAIL":
      if (state.phase === "idle" || TERMINAL_PHASES.has(state.phase)) return noop(state);
      return halt("failed", "fail");
  }
}
