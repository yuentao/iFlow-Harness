import type { HostSettingsUi, UiDensity, UiFontSize } from "../../../shared/messages";

/**
 * `iflow.uiFontSize` / `iflow.uiDensity` → CSS multipliers.
 *
 * Text sizes come from the semantic ramp in styles.css (title 16 / body 14 /
 * label 13 / caption 12 / micro 11), each multiplied by `--ui-font-scale`.
 * Standard is the 1.0 baseline; compact and large preserve the previous
 * effective sizes without producing fractional author px. Density scales
 * Tailwind's `--spacing` token instead.
 */
const UI_FONT_SCALES: Record<UiFontSize, number> = { compact: 0.92, standard: 1, large: 1.1 };
const UI_DENSITY_SCALES: Record<UiDensity, number> = {
  compact: 0.92,
  standard: 1,
  comfortable: 1.12,
};

export function applyUiScale(fontSize: UiFontSize, density: UiDensity): void {
  const style = document.documentElement.style;
  style.setProperty("--ui-font-scale", String(UI_FONT_SCALES[fontSize] ?? UI_FONT_SCALES.standard));
  style.setProperty("--ui-density", String(UI_DENSITY_SCALES[density] ?? UI_DENSITY_SCALES.standard));
}

/** Package-default mirror used before the first hostSettings message and by
 * the browser mock (the host pushes the effective values on ready). */
export const DEFAULT_HOST_SETTINGS: HostSettingsUi = {
  nextStepSuggestions: true,
  autoCompressOnIdle: false,
  autoMemoryCapture: true,
  autoTitle: true,
  efficiencyMode: "steady",
  memoryExtractTimeoutSeconds: 90,
  memoryMaintenanceEnabled: false,
  memoryMaintenanceIntervalDays: 7,
  memoryMaintenanceIdleMinutes: 15,
  memoryMaintenanceGlobalTokenBudget: 4000,
  memoryMaintenanceProjectTokenBudget: 2500,
  memoryMaintenanceTotalTokenBudget: 12000,
  memoryMaintenanceStrategy: "report",
  nextStepTimeoutSeconds: 25,
  compressTimeoutSeconds: 0,
  autoCompressThresholdPercent: 95,
  restoreLastSession: false,
  autoOpenPanel: false,
  warmStart: true,
  soundFeedback: true,
  osNotifications: "approvals",
  language: "",
  theme: "auto",
  auroraIntensity: 35,
  uiFontSize: "standard",
  uiDensity: "standard",
  nodePath: "",
  checkpoints: true,
  checkpointMaxFiles: 50_000,
  checkpointMaxFileMB: 300,
  checkpointDir: "",
  checkpointMaxTurns: 0,
  checkpointMaxSizeMB: 0,
  contextWindowOverrides: [],
  costTable: [],
  thinkingModelRules: [],
  superAgentMaxConcurrent: 5,
  superAgentMaxAttempts: 2,
  superAgentDependencyPolicy: "block",
  superAgentIntegration: "merge",
  superAgentMaxWorktrees: 10,
  superAgentKeepWorktree: false,
  superAgentFullTrust: false,
  superAgentDefaultWorkspace: "",
};

/** Debounce window for identical outgoing messages (double-click guard). */
export const SEND_DEBOUNCE_MS = 400;
/** Failsafe: drop the switch lock even if the host never confirms. */
export const PENDING_TIMEOUT_MS = 10_000;
/** Min interval between full re-sync requests (unanchorable blockPatch). */
export const RESYNC_THROTTLE_MS = 1_000;
/** Lifetime of a WebView-local notice (UI-audit 4.9: transient, ~4s). */
export const LOCAL_TOAST_MS = 4000;

/**
 * Module-level mutable runtime state shared by the root store, the domain
 * slices and the host-message handlers. These were module-scope `let`s in
 * store.ts before the split; grouping them here keeps the exact same lifetime
 * (a `vi.resetModules()` yields a fresh object, as before).
 */
export const rt = {
  pendingTimer: null as ReturnType<typeof setTimeout> | null,
  lastSentKey: "",
  lastSentAt: 0,
  lastResyncAt: 0,
  resyncTimer: null as ReturnType<typeof setTimeout> | null,
  toastSeq: 0,
  superResidueRequestSeq: 0,
  superProfileModelsRequestSeq: 0,
};

/**
 * `superProfileModelsView` 的列表属于**某一次选择**：超流体 API 配置指针
 * （`iflow.superAgentProfile`）换了名字，旧端点的列表就不再是当前选择的结果，
 * 必须立刻作废（下拉回到加载态等新回包）。宿主回推（含外部手改 settings.json）
 * 与本地乐观更新都按这一条判断；两边都 trim 后比较，只有新快照显式带字符串
 * 时才算「变化」，避免缺字段的回包把列表误清。
 */
export function superProfilePointerCleared(
  prev: Partial<HostSettingsUi>,
  next: Partial<HostSettingsUi>,
): boolean {
  return (
    typeof next.superAgentProfile === "string" &&
    next.superAgentProfile.trim() !== (prev.superAgentProfile ?? "").trim()
  );
}

// --- turn-finished / turn-failed sound cues (Web Audio, no asset files) ------

let audioCtx: AudioContext | null = null;

/** One envelope-shaped oscillator blip. */
function blip(
  ctx: AudioContext,
  freq: number,
  startAt: number,
  duration: number,
  type: OscillatorType,
  peak: number,
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startAt);
  // Quick attack, exponential decay — reads as a UI cue, not an alarm.
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(peak, startAt + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(startAt);
  osc.stop(startAt + duration + 0.02);
  // Release the graph nodes once the oscillator finishes. Without this every
  // cue leaves an osc+gain pair connected to the destination for the lifetime
  // of the AudioContext, which accumulates over a long webview session.
  osc.onended = () => {
    osc.disconnect();
    gain.disconnect();
  };
}

/**
 * Autoplay-policy unlock: create/resume the AudioContext inside a user
 * gesture. An AudioContext lazily created at cue time (turn end — focus is
 * typically in the editor, not this webview) starts "suspended" and its
 * resume() never settles without a gesture, so the cue stays silent. Creating
 * it during any click/keypress in the panel leaves it "running" for good;
 * the gesture listeners are attached once in setupHostListener.
 */
export function unlockAudio(): void {
  try {
    audioCtx ??= new AudioContext();
    if (audioCtx.state === "suspended") void audioCtx.resume().catch(() => {});
  } catch {
    // Audio unavailable (headless/hostile env) — the cue is best-effort.
  }
}

/**
 * Synthesized cues — three distinct subjects, three distinct sounds:
 * - "done": rising two-tone chime (E5 → G5), short and positive. A real turn
 *   finished (user turn, or the main session's Super Agent report turn).
 * - "error": falling double-buzz (A3 → F3, square), unmistakably wrong.
 * - "child": ONE child session settled — a single low, short, quiet note
 *   (D5 sine, 0.11s, peak 0.06). Deliberately lighter than "done": one child
 *   finishing is progress, not the whole task finishing, and users asked for
 *   the two to be tellable apart by ear alone.
 * Volume kept low (≤0.08 peak); ~0.35s total, never overlaps the next turn.
 */
export function playCue(kind: "done" | "error" | "child"): void {
  try {
    unlockAudio();
    const ctx = audioCtx;
    if (!ctx || ctx.state === "closed") return; // Audio unavailable / closed
    // Scheduling while the context is "suspended" pins notes to a frozen
    // currentTime and they never sound even after a later resume. Schedule
    // only once the context is actually running; the gesture pre-unlock in
    // setupHostListener normally makes this a no-op, but turn-end cues can
    // still arrive before the first gesture inside the webview.
    const schedule = () => {
      try {
        const t = ctx.currentTime + 0.01;
        if (kind === "done") {
          blip(ctx, 659.25, t, 0.14, "sine", 0.08);
          blip(ctx, 783.99, t + 0.13, 0.2, "sine", 0.08);
        } else if (kind === "child") {
          blip(ctx, 587.33, t, 0.11, "sine", 0.06);
        } else {
          blip(ctx, 220, t, 0.13, "square", 0.05);
          blip(ctx, 174.61, t + 0.15, 0.2, "square", 0.05);
        }
      } catch {
        // Audio unavailable (headless/hostile env) — the cue is best-effort.
      }
    };
    if (ctx.state === "suspended") {
      void ctx.resume().then(schedule).catch(() => {});
    } else {
      schedule();
    }
  } catch {
    // Audio unavailable (headless/hostile env) — the cue is best-effort.
  }
}
