import { useEffect, useMemo, useRef, useState, type DragEvent, type MouseEvent as ReactMouseEvent } from "react";
import { AlertTriangle, ArrowDown, ArrowUp, ChevronDown, FileCode, Folder as FolderIcon, GitBranch, Globe, ListOrdered, Loader2, Pencil, Play, SquareTerminal, Trash2, X } from "lucide-react";
import { collectUserPromptTexts, MEMORY_CURATE_COMPOSER_ID_BASE, type Block, type ContextRefUi, type FileHitUi, type ModelInfoUi, type QueuedPromptUi, type SkillInfo, type SlashCommand } from "../../../shared/messages";
import { SKILL_COMMAND } from "../../../shared/skills";
import { isTerminalSuperStatus } from "../../../shared/super-agent";
import { useChat } from "../store";
import { useHostMessage } from "../use-host-message";
import { t } from "../i18n";
import { Button, ConfirmDialog, ICON_INLINE, IconButton } from "./ui";
import { ComposerAttachments, ComposerImagePreviews, type ImageAttachment } from "./ComposerAttachments";
import { useComposerEnhance } from "./ComposerEnhance";
import { useComposerHistory } from "./ComposerHistory";
import { ComposerMentionMenu, type MentionSourceAction } from "./ComposerMentionMenu";
import { ComposerSlashMenu } from "./ComposerSlashMenu";
import { ComposerSuggestions } from "./ComposerSuggestions";
import { ComposerToolbar } from "./ComposerToolbar";
import { ComposerWorkspaceRoots } from "./ComposerWorkspaceRoots";

export { SessionUsageChip } from "./ComposerUsageChip";
export type { ImageAttachment } from "./ComposerAttachments";

const MAX_IMAGES = 4;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
/** Cap for staging non-image files through the host (base64 round-trip). */
const MAX_FILE_BYTES = 50 * 1024 * 1024;

/**
 * Failsafes for the composer's request-in-flight indicators. Each control
 * that locks itself while waiting for a host reply must release even when the
 * reply never lands (host crash / dropped message) — a spinner stuck forever
 * is worse than no spinner.
 */
const MENTION_SEARCH_TIMEOUT_MS = 10_000;
const CONTEXT_RESOLVE_TIMEOUT_MS = 15_000;
const STAGE_TIMEOUT_MS = 30_000;
// 仅当宿主完全不回话时的兜底：正常路径由宿主把 cancelling 清回 false /
// status 离开 streaming 收尾（宿主自己有 15s 的落定上限 + 强制重启兜底）。
const STOP_TIMEOUT_MS = 30_000;
/** 「压缩上下文」按钮的本地防抖：连点只发一条 compressNow（宿主另有单飞锁）。 */
const COMPRESS_BUTTON_DEBOUNCE_MS = 1_500;

const IMAGE_EXT = /\.(png|jpe?g|gif|webp|bmp|svg)$/i;

/** UI-audit 4.6: context cards collapse to one-line chips; beyond this many
 * the rest fold behind a "+N" chip so a stack of sources cannot eat the
 * composer's height. */
const CONTEXT_CHIP_MAX = 3;

/** Icon per context-card source kind — shared by the collapsed chip row and
 * the expanded preview header. */
function contextIcon(kind: ContextRefUi["kind"]): typeof FileCode {
  return kind === "code"
    ? FileCode
    : kind === "folder"
      ? FolderIcon
      : kind === "problems"
        ? AlertTriangle
        : kind === "git"
          ? GitBranch
          : kind === "terminal"
            ? SquareTerminal
            : Globe;
}

function isImageFile(file: File): boolean {
  // Clipboard files may carry an empty MIME type — fall back to the extension.
  return file.type.startsWith("image/") || IMAGE_EXT.test(file.name);
}

function imageMime(file: File): string {
  if (file.type) return file.type;
  const m = IMAGE_EXT.exec(file.name);
  if (!m) return "application/octet-stream";
  const ext = m[1]!.toLowerCase();
  if (ext === "svg") return "image/svg+xml";
  if (ext === "jpg") return "image/jpeg";
  return `image/${ext}`;
}

/** Stable empty fallbacks — a fresh `[]` per selector call would re-render on
 * every store change (zustand compares with Object.is). */
const EMPTY_COMMANDS: SlashCommand[] = [];
const EMPTY_SKILLS: SkillInfo[] = [];
const EMPTY_MODELS: ModelInfoUi[] = [];
const EMPTY_BLOCKS: Block[] = [];

/**
 * 面板本地 slash 指令：`/memory-curate` 立即跑一轮记忆整理。
 *
 * 它不是 CLI 指令（CLI 不认识，会被当成 unknown command 而模型看不到），
 * 也不该走模型：与记忆页的「整理记忆」按钮一样直接调用宿主
 * `curateMemoryNow`（同一条 MaintenanceScheduler 通道）。
 */
export const MEMORY_CURATE_COMMAND = "memory-curate";

/** 文本是否恰好是该指令（允许前后空白；带参数时按普通提示词处理）。 */
export function isMemoryCurateCommand(text: string): boolean {
  return text.trim().toLowerCase() === `/${MEMORY_CURATE_COMMAND}`;
}

/**
 * 文本是否是该指令的调用——精确输入或带参数都算。
 *
 * 带参数也必须拦截：CLI 不认识 `/memory-curate`，字面指令会落到模型前的
 * unknown command 上，模型看不到正文。只认「指令名 + 空白/结束」，避免把
 * `/memory-curated` 之类同前缀的词误判成该指令。
 */
export function isMemoryCurateInvocation(text: string): boolean {
  const value = text.trim().toLowerCase();
  const prefix = `/${MEMORY_CURATE_COMMAND}`;
  if (!value.startsWith(prefix)) return false;
  const next = value.charAt(prefix.length);
  return next === "" || /\s/.test(next);
}

/** 该指令后面的参数部分（无参数时为空串）。 */
function memoryCurateArgs(text: string): string {
  return text
    .trim()
    .slice(`/${MEMORY_CURATE_COMMAND}`.length)
    .trim();
}

const EMPTY_QUEUE: QueuedPromptUi[] = [];

/**
 * M2 P0-3 queued-message strip. Subscribes to the queue ARRAY itself — the
 * same isolation pattern as SessionUsageChip: blockPatch re-clones the tail,
 * so only this small strip re-renders when the queue changes, never the
 * whole Composer. Renders nothing while the queue is empty and unpaused.
 */
function QueueStrip() {
  const queue = useChat((s) => s.state?.queue ?? EMPTY_QUEUE);
  const paused = useChat((s) => s.state?.queuePaused ?? false);
  const send = useChat((s) => s.send);
  // Destructive actions share the one modal confirm language (P1-8).
  const [confirmClear, setConfirmClear] = useState(false);
  // The strip collapses to a one-line summary by default: the transcript echo
  // bubble already shows the queued content above the streaming pill, so an
  // always-expanded list stacked a second copy of the same text. Click the
  // header to manage entries (interrupt / take back / reorder / delete).
  const [expanded, setExpanded] = useState(false);
  if (queue.length === 0 && !paused) return null;
  const act = (action: "edit" | "delete" | "move" | "sendNow" | "resume" | "clear", id?: string, delta?: number): void => {
    send({ type: "queueAction", action, id, delta });
  };
  return (
    <div className="mb-2 overflow-hidden rounded-lg border border-border bg-surface/70 shadow-card">
      <div className={`flex items-center gap-1.5 px-2.5 py-1 ${expanded && queue.length > 0 ? "border-b border-border/60" : ""}`}>
        <button
          type="button"
          className="flex min-w-0 items-center gap-1.5 rounded disabled:cursor-default"
          title={expanded ? t("收起") : t("展开")}
          disabled={queue.length === 0}
          onClick={() => setExpanded((v) => !v)}
        >
          <ListOrdered className="size-3.5 shrink-0 text-primary" />
          <span className="text-ui-caption font-medium text-foreground">
            {t("队列 · {0} 条待发送", queue.length)}
          </span>
          {queue.length > 0 && (
            <ChevronDown className={`size-3 shrink-0 text-muted-foreground transition-transform duration-150 ${expanded ? "rotate-180" : ""}`} />
          )}
        </button>
        {paused && (
          <span className="inline-flex items-center gap-1 rounded border border-warning/50 bg-warning/10 px-1.5 py-0.5 text-ui-caption text-warning">
            <AlertTriangle className="size-2.5" /> {t("已暂停")}
          </span>
        )}
        <div className="ml-auto flex items-center gap-1">
          {paused && queue.length > 0 && (
            <Button
              variant="primary-soft"
              size="sm"
              icon={<Play className={ICON_INLINE} />}
              title={t("继续依序发送队列")}
              onClick={() => act("resume")}
            >
              {t("继续")}
            </Button>
          )}
          {queue.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              icon={<Trash2 className={ICON_INLINE} />}
              className="hover:text-destructive"
              title={t("清空队列")}
              onClick={() => setConfirmClear(true)}
            >
              {t("清空")}
            </Button>
          )}
        </div>
      </div>
      {expanded && queue.length > 0 && (
        <ul className="max-h-32 overflow-y-auto">
          {queue.map((q, i) => (
            <li
              key={q.id}
              className="group flex items-center gap-1.5 border-b border-border/40 px-2.5 py-1 last:border-b-0 hover:bg-accent/30"
            >
              <span className="w-4 shrink-0 text-right font-mono text-ui-caption text-muted-foreground/80">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate text-ui-caption text-foreground" title={q.text}>
                {q.text || t("（附件消息）")}
              </span>
              {q.attachments.length > 0 && (
                <span className="shrink-0 rounded border border-border bg-surface px-1 font-mono text-ui-micro text-muted-foreground">
                  {t("附件 {0}", q.attachments.length)}
                </span>
              )}
              <span className="flex shrink-0 items-center gap-0.5 opacity-40 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                <IconButton
                  icon={<Play className={ICON_INLINE} />}
                  label={t("打断并立即发送")}
                  size="sm"
                  onClick={() => act("sendNow", q.id)}
                />
                <IconButton
                  icon={<Pencil className={ICON_INLINE} />}
                  label={t("取回编辑")}
                  size="sm"
                  onClick={() => send({ type: "queueAction", action: "edit", id: q.id, requestId: ++queueEditSeqGlobal.current })}
                />
                <IconButton
                  icon={<ArrowUp className={ICON_INLINE} />}
                  label={t("上移")}
                  size="sm"
                  disabled={i === 0}
                  onClick={() => act("move", q.id, -1)}
                />
                <IconButton
                  icon={<ArrowDown className={ICON_INLINE} />}
                  label={t("下移")}
                  size="sm"
                  disabled={i === queue.length - 1}
                  onClick={() => act("move", q.id, 1)}
                />
                <IconButton
                  icon={<X className={ICON_INLINE} />}
                  label={t("删除")}
                  size="sm"
                  tone="danger"
                  onClick={() => act("delete", q.id)}
                />
              </span>
            </li>
          ))}
        </ul>
      )}
      {confirmClear && (
        <ConfirmDialog
          title={t("清空队列")}
          message={t("确定清空队列中全部 {0} 条待发送消息吗？", queue.length)}
          confirmLabel={t("清空")}
          onConfirm={() => {
            setConfirmClear(false);
            act("clear");
          }}
          onCancel={() => setConfirmClear(false)}
        />
      )}
    </div>
  );
}

/** QueueStrip's edit round-trip ids share one counter with the Composer's
 * queueEdited listener matching (module-level: the strip is a sibling). */
const queueEditSeqGlobal = { current: 0 };

export function Composer() {
  // P2-1 selector split: the composer previously subscribed to the whole
  // state object, re-rendering on every blockPatch (up to 12.5/s during
  // streaming). Each field below is a primitive or a reference carried over
  // by the patch's metadata spread — none change while blocks stream.
  const status = useChat((s) => s.state?.status ?? null);
  const replaying = useChat((s) => s.state?.replaying ?? false);
  const initializing = useChat((s) => s.state?.initializing ?? false);
  /** 宿主 `/init` 索引进行中：防呆，禁用发送（按钮/回车）。 */
  const initIndexRunning = useChat((s) => s.initIndexRunning);
  /** 宿主权威的「正在停止」标记（见 SessionState.cancelling）。 */
  const hostCancelling = useChat((s) => s.state?.cancelling ?? false);
  const needsSetup = useChat((s) => s.state?.auth.needsSetup ?? false);
  /** 压缩回合进行中（宿主权威，见 SessionState.compressing）。 */
  const compressing = useChat((s) => s.state?.compressing ?? false);
  /** 有 user 块 = 有可压缩的对话内容；空会话点压缩没有意义。 */
  const hasCompressible = useChat((s) =>
    (s.state?.blocks ?? EMPTY_BLOCKS).some((block) => block.kind === "user"),
  );
  const pendingApproval = useChat((s) => s.state?.pendingApproval ?? null);
  const pendingQuestions = useChat((s) => s.state?.pendingQuestions ?? null);
  /** 远程接续按钮只在机器人已启用时渲染；状态来自设置页的 qqSettings 快照。 */
  const qqEnabled = useChat((s) => s.qqSettings?.enabled ?? false);
  /** host 权威的远程接续内存态：true 时冻结本地全部干预，转录仍只读可滚动。 */
  const remoteTakeover = useChat((s) => s.remoteTakeover ?? false);
  const commands = useChat((s) => s.state?.commands ?? EMPTY_COMMANDS);
  const skills = useChat((s) => s.state?.skills ?? EMPTY_SKILLS);
  const models = useChat((s) => s.state?.models ?? EMPTY_MODELS);
  const currentModelId = useChat((s) => s.state?.currentModelId ?? null);
  const thinkLevel = useChat((s) => s.state?.thinkLevel ?? "auto");
  /** 提示词档位（效率开关）：全局用户设置，子会话跟随；缺省按默认「平稳」。 */
  const efficiencyMode = useChat((s) => s.hostSettings?.efficiencyMode ?? "steady");
  const updateHostSetting = useChat((s) => s.updateHostSetting);
  /** Turn-end model predictions; host metadata, cleared when a new turn starts. */
  const suggestions = useChat((s) => s.state?.nextStepSuggestions);
  /** The prediction call is running: render the pill in the chips' slot. */
  const suggestionsLoading = useChat((s) => s.state?.nextStepLoading ?? false);
  // 子会话仍在跑时不能换模型（在途子会话会用错模型）。只供模型下拉用，
  // 不并入 controlsLocked —— 主会话跑子会话时仍必须能发消息 / enhance。
  const superActive = useChat((s) =>
    (s.state?.superSessions ?? []).some((session) => !isTerminalSuperStatus(session.status)),
  );
// Hard evidence only: thinking===false comes from an explicit
// iflow.thinkingModelRules entry (supportsThinking:false) evaluated by the
// host; unknown (undefined) stays ALLOWED — the CLI's own rejection is
// friendly-toasted in setThink instead of pre-gated here.
const thinkUnsupported = models.find((m) => m.id === currentModelId)?.thinking === false;
  const pending = useChat((s) => s.pending);
  const beginPending = useChat((s) => s.beginPending);
  const send = useChat((s) => s.send);
  // 多仓库协作：根子集投影（宿主持有，单根工作区为 null → 不渲染选择器）。
  const workspaceRoots = useChat((s) => s.state?.workspaceRoots ?? null);
  // Stop is only meaningful for a real generation: beginReplay() also reports
  // status "streaming", so replaying and initializing must be excluded.
  //
  // Deliberately NOT gated on a pending approval / question card: those cards
  // stay interactive while a turn streams (pitfall #12), and the ESC handler
  // below stops the turn in exactly that state. Gating the button gave one
  // feature two different rules — worse, the slot then rendered an ENABLED
  // 发送/派发 button, so clicking where Stop had been dispatched the typed
  // text as a child session instead of stopping. One semantic: while a real
  // turn runs, Stop is there.
  const streaming = status === "streaming";
  const canStop = streaming && !replaying && !initializing && !remoteTakeover;
  /** 接管态关闭接续的二次确认：确认后才真正发 stop，避免误触断掉远程会话。
   *  ConfirmDialog 走 portal 到 body，不受本卡片 overflow-hidden / 冻结门控影响。 */
  const [takeoverConfirmOpen, setTakeoverConfirmOpen] = useState(false);
  const [text, setText] = useState("");
  const [images, setImages] = useState<ImageAttachment[]>([]);
  /** 图片数量的即时读数：窗口消息监听只挂载一次，闭包里的 `images` 永远是
   *  首帧值；「已附加 N 张 / 已忽略 N 张」的提示必须按当下数量算。 */
  const imagesRef = useRef<ImageAttachment[]>([]);
  useEffect(() => {
    imagesRef.current = images;
  }, [images]);
  /** Non-image attachments (chips only — paths ride the sendPrompt message,
   * they never pollute the draft text the user types). The id decouples chip
   * identity from the path: picking the same file twice yields two removable
   * chips instead of one key collision. */
  const [attachments, setAttachments] = useState<Array<{ id: number; name: string; path: string }>>([]);
  /** Placeholder chips for files currently being staged through the host: the
   * real chips only appear when `stagedFiles` comes back, so a large paste/drop
   * used to leave the composer unchanged for seconds. */
  const [staging, setStaging] = useState<Array<{ id: number; name: string }>>([]);
  /** requestId → placeholder chip ids + failsafe timer. */
  const stagingRef = useRef(new Map<number, { ids: number[]; timer: ReturnType<typeof setTimeout> }>());
  /** @-mention file/folder search in flight (spinner row in the popup). */
  const [mentionSearching, setMentionSearching] = useState(false);
  const mentionSearchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Context cards being resolved by the host (@folder/@problems/@git/@url):
   * a URL fetch can take seconds, so the chip row shows a placeholder. */
  const [resolvingContexts, setResolvingContexts] = useState<Array<{ id: number; label: string }>>([]);
  const resolveTimers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  /** Stop request in flight: the Stop button spins (and ignores repeats) until
   * the turn settles or the failsafe fires. */
  const [stopping, setStopping] = useState(false);
  const stopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** M2 P0-4: context cards above the composer (right-click selection +
   * @folder/@problems/@git/@url). Generalizes the old single code card;
   * each card is removable, the host assembles all of them at send time. */
  const [contexts, setContexts] = useState<ContextRefUi[]>([]);
  /** UI-audit 4.6: chips are collapsed by default; this is the one card whose
   * preview is open (null = none). */
  const [expandedContextId, setExpandedContextId] = useState<string | null>(null);
  /** "+N" chip: reveal the sources beyond CONTEXT_CHIP_MAX. */
  const [showAllContexts, setShowAllContexts] = useState(false);
  /** The card whose preview is open — a removed id simply collapses it. */
  const expandedContext = contexts.find((c) => c.id === expandedContextId) ?? null;

  /** Remove a context source (the host re-assembles the rest at send time). */
  function removeContext(id: string): void {
    setContexts((prev) => prev.filter((x) => x.id !== id));
    setExpandedContextId((cur) => (cur === id ? null : cur));
  }
  const contextSeq = useRef(0);
  const stageSeq = useRef(0);
  const attachSeq = useRef(0);

  // --- request-in-flight feedback (item: "锁而不示") -----------------------
  /** Register placeholder chips for one stageFiles round trip. */
  function trackStaging(requestId: number, names: string[]): void {
    const entries = names.map((name) => ({ id: ++attachSeq.current, name }));
    setStaging((prev) => [...prev, ...entries]);
    const timer = setTimeout(() => {
      stagingRef.current.delete(requestId);
      setStaging((prev) => prev.filter((s) => !entries.some((e) => e.id === s.id)));
      showNote(t("添加文件超时了，请重试"));
    }, STAGE_TIMEOUT_MS);
    stagingRef.current.set(requestId, { ids: entries.map((e) => e.id), timer });
  }
  /** Drop the placeholders of a stageFiles round trip (reply or timeout). */
  function settleStaging(requestId: number): void {
    const entry = stagingRef.current.get(requestId);
    if (!entry) return;
    stagingRef.current.delete(requestId);
    clearTimeout(entry.timer);
    setStaging((prev) => prev.filter((s) => !entry.ids.includes(s.id)));
  }
  /** Show a "resolving" chip until the contextResolved reply (or timeout). */
  function trackContextResolve(requestId: number, label: string): void {
    setResolvingContexts((prev) => [...prev, { id: requestId, label }]);
    const timer = setTimeout(() => {
      resolveTimers.current.delete(requestId);
      pendingContextResolves.current.delete(requestId);
      setResolvingContexts((prev) => prev.filter((c) => c.id !== requestId));
      showNote(t("读取上下文超时了，请重试"));
    }, CONTEXT_RESOLVE_TIMEOUT_MS);
    resolveTimers.current.set(requestId, timer);
  }
  function settleContextResolve(requestId: number): void {
    const timer = resolveTimers.current.get(requestId);
    if (timer) {
      clearTimeout(timer);
      resolveTimers.current.delete(requestId);
    }
    setResolvingContexts((prev) => prev.filter((c) => c.id !== requestId));
  }
  /** Stop the running turn once; the button spins until the turn settles. */
  function stopGeneration(): void {
    // Idempotent: while either the host-owned `cancelling` or this local
    // optimistic flag says a stop is in flight, a repeat click is a no-op.
    // The old code only guarded the local flag and let it expire after 10s
    // while the turn was STILL streaming, so every click re-sent `cancel` and
    // the button ping-ponged between 「停止生成」 and 「正在停止…」.
    if (stopping || hostCancelling) return;
    setStopping(true);
    send({ type: "cancel" });
    if (stopTimer.current) clearTimeout(stopTimer.current);
    // Failsafe for a host that never answers at all (e.g. an older build
    // without `cancelling`). The normal release is the host clearing
    // `cancelling` / the status leaving streaming — both handled below.
    stopTimer.current = setTimeout(() => {
      stopTimer.current = null;
      setStopping(false);
    }, STOP_TIMEOUT_MS);
  }
  // The turn left streaming (cancel landed, host settled, or a forced restart)
  // → release the Stop spinner. Never release it on a timer while the host
  // still reports streaming: that was the 「点了没反应」 loop.
  useEffect(() => {
    if (!canStop && stopping) {
      if (stopTimer.current) {
        clearTimeout(stopTimer.current);
        stopTimer.current = null;
      }
      setStopping(false);
    }
  }, [canStop, stopping]);
  /** 渲染用的进行态：宿主权威标记或本地即时反馈。 */
  const stopPending = stopping || hostCancelling;
  /**
   * 「压缩上下文」按钮：一次点击只发一条 `compressNow`。
   *
   * 本地 1.5s 防抖（宿主另有 compressTurnActive 单飞锁）：连点 / 双击不会
   * 连发两条。`compressing` 是宿主权威的压缩进行态，用来把按钮切成 spinner；
   * 一旦它变 false（成功 / 失败 / 取消），本地锁立即释放。
   */
  const [compressLocked, setCompressLocked] = useState(false);
  const compressLockRef = useRef(false);
  const compressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const releaseCompressLock = (): void => {
    compressLockRef.current = false;
    if (compressTimer.current) {
      clearTimeout(compressTimer.current);
      compressTimer.current = null;
    }
    setCompressLocked(false);
  };
  useEffect(() => {
    // 宿主权威的压缩态已结束（成功 / 失败 / 取消）→ 立即释放本地锁。
    if (!compressing && compressLockRef.current) releaseCompressLock();
  }, [compressing]);
  function compressNow(): void {
    // 同步锁（ref）：同一 tick 内的两次点击也只会发一条。
    if (compressLockRef.current) return;
    compressLockRef.current = true;
    setCompressLocked(true);
    send({ type: "compressNow" });
    if (compressTimer.current) clearTimeout(compressTimer.current);
    // 宿主不回话时的兜底（会话未就绪 / 守卫早退不会有 compressing 翻转）。
    compressTimer.current = setTimeout(releaseCompressLock, COMPRESS_BUTTON_DEBOUNCE_MS);
  }
  /** 禁用条件：会话没准备好 / 正在生成 / 正在停止 / 正在压缩 / 无内容可压。 */
  const compressBlocked =
    needsSetup ||
    replaying ||
    initializing ||
    streaming ||
    hostCancelling ||
    compressing ||
    compressLocked ||
    !hasCompressible ||
    remoteTakeover;
  const compressPending = compressing || compressLocked;
  // ESC's window listener only depends on canStop; the ref keeps it on the
  // CURRENT stopping state instead of the render that registered it.
  const stopRef = useRef<() => void>(() => {});
  stopRef.current = stopGeneration;
  // Unmount: never leave a timer behind (the panel can be closed mid-flight).
  useEffect(
    () => () => {
      if (mentionSearchTimer.current) clearTimeout(mentionSearchTimer.current);
      if (stopTimer.current) clearTimeout(stopTimer.current);
      if (compressTimer.current) clearTimeout(compressTimer.current);
      for (const entry of stagingRef.current.values()) clearTimeout(entry.timer);
      for (const timer of resolveTimers.current.values()) clearTimeout(timer);
    },
    [],
  );
  /** M2 P0-4: resolveContext request id generator + in-flight registry.
   * The reply must match by id against the SET — matching only the latest
   * id silently dropped every slower reply (URL fetches run up to 10s; a
   * folder/problems card issued meanwhile killed the URL card entirely). */
  const contextResolveSeq = useRef(0);
  const pendingContextResolves = useRef(new Set<number>());
  const taRef = useRef<HTMLTextAreaElement>(null);

  // Turn-end suggestions: local dismissal hides this batch until the next
  // prediction arrives (the host stores each batch as a fresh array, so
  // identity is the batch key).
  const [suggestionsHidden, setSuggestionsHidden] = useState(false);
  const lastSuggestionsRef = useRef<string[] | undefined>(undefined);
  useEffect(() => {
    if (lastSuggestionsRef.current !== suggestions) {
      lastSuggestionsRef.current = suggestions;
      setSuggestionsHidden(false);
    }
  }, [suggestions]);
  /** Candidate-word semantics: insert at the caret (empty composer = plain
   * fill) and keep focus in the textarea — never auto-send, and never retract
   * the batch: the other candidates are still one click away. The row is
   * retired by its close button or by the host when the user actually sends. */
  const applySuggestion = (value: string): void => {
    const ta = taRef.current;
    const start = ta?.selectionStart ?? text.length;
    const end = ta?.selectionEnd ?? text.length;
    setText(`${text.slice(0, start)}${value}${text.slice(end)}`);
    requestAnimationFrame(() => {
      ta?.focus();
      const caret = start + value.length;
      ta?.setSelectionRange(caret, caret);
    });
  };

  // Drag-and-drop file attachment: dropping files/photos from the OS or editor
  // onto the composer routes them through the same staging paths as paste. The
  // `dragover` preventDefault is what lets the webview receive the drop
  // instead of VSCode opening the file in an editor.
  const [dragOver, setDragOver] = useState(false);
  const onDragOver = (e: DragEvent<HTMLDivElement>) => {
    if (!Array.from(e.dataTransfer.types).includes("Files")) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    setDragOver(true);
  };
  const onDragLeave = (e: DragEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragOver(false);
  };
  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    if (!Array.from(e.dataTransfer.types).includes("Files")) return;
    e.preventDefault();
    setDragOver(false);
    const files = Array.from(e.dataTransfer.files ?? []);
    if (files.length === 0) return;
    const imgs = files.filter(isImageFile);
    const others = files.filter((f) => !isImageFile(f));
    if (imgs.length > 0) addImages(imgs);
    if (others.length > 0) addOtherFiles(others);
  };

  // Drag the top edge to resize the composer height. The handle writes an
  // explicit pixel height; the textarea area (flex-1) fills the remaining
  // space, so the input grows/shrinks with the drag.
  // Upper bound is viewport-relative (45vh): a fixed pixel cap lets a short
  // panel get swallowed whole by a dragged-tall composer (the message list
  // would collapse to nothing). 200px floor keeps the cap sane on tiny
  // viewports; a resize listener re-clamps an already-set height when the
  // window shrinks below it.
  const rootRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | null>(null);
  // The default (content-sized) height doubles as the drag floor: measured
  // once on mount while `height` is still null, so shrinking all the way
  // lands exactly on the initial look — the composer never renders shorter
  // than it started. 110 is only a pre-measure fallback.
  const minComposerHeight = useRef(110);
  useEffect(() => {
    if (rootRef.current) minComposerHeight.current = rootRef.current.offsetHeight;
  }, []);
  const resizing = useRef(false);
  const startY = useRef(0);
  const startH = useRef(0);
  const maxComposerHeight = () => Math.max(200, Math.floor(window.innerHeight * 0.45));
  useEffect(() => {
    const onWinResize = () =>
      setHeight((h) => (h === null ? h : Math.min(h, maxComposerHeight())));
    window.addEventListener("resize", onWinResize);
    return () => window.removeEventListener("resize", onWinResize);
  }, []);
  const onResizeMove = (e: MouseEvent) => {
    if (!resizing.current) return;
    const delta = startY.current - e.clientY; // drag up → taller
    setHeight(Math.min(maxComposerHeight(), Math.max(minComposerHeight.current, startH.current + delta)));
  };
  const stopResize = () => {
    if (!resizing.current) return;
    resizing.current = false;
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
    window.removeEventListener("mousemove", onResizeMove);
    window.removeEventListener("mouseup", stopResize);
  };
  const startResize = (e: ReactMouseEvent) => {
    e.preventDefault();
    resizing.current = true;
    startY.current = e.clientY;
    startH.current = rootRef.current?.offsetHeight ?? 160;
    document.body.style.cursor = "row-resize";
    document.body.style.userSelect = "none";
    window.addEventListener("mousemove", onResizeMove);
    window.addEventListener("mouseup", stopResize);
  };

  // --- @-mention file search (M5) ---
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionHits, setMentionHits] = useState<FileHitUi[]>([]);
  const [mentionIndex, setMentionIndex] = useState(0);
  /** Active @-mention row — kept in a ref so keyboard navigation can scroll
   * it into view when the popup overflows. */
  const mentionActiveRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    mentionActiveRef.current?.scrollIntoView({ block: "nearest" });
  }, [mentionIndex, mentionHits.length]);
  const searchSeq = useRef(0);

  useEffect(() => {
    if (mentionQuery === null) {
      setMentionSearching(false);
      if (mentionSearchTimer.current) {
        clearTimeout(mentionSearchTimer.current);
        mentionSearchTimer.current = null;
      }
      return;
    }
    const raw = mentionQuery.trim();
    if (raw.toLowerCase().startsWith("url:")) return; // URL source: no file search
    // M2 P0-4: "@/…" searches folders (host derives the dir set from the
    // same file cache); plain "@" tokens keep searching files.
    const folder = raw.startsWith("/");
    const q = folder ? raw.slice(1) : raw;
    const requestId = ++searchSeq.current;
    // W5: read `send` from the store imperatively — its reference is stable,
    // so the effect legitimately depends only on `mentionQuery` (no eslint
    // suppression needed).
    const timer = setTimeout(() => {
      setMentionSearching(true);
      if (mentionSearchTimer.current) clearTimeout(mentionSearchTimer.current);
      mentionSearchTimer.current = setTimeout(() => {
        mentionSearchTimer.current = null;
        setMentionSearching(false);
      }, MENTION_SEARCH_TIMEOUT_MS);
      useChat.getState().send({ type: "searchFiles", requestId, query: q, kind: folder ? "folder" : "file" });
    }, 120);
    return () => clearTimeout(timer);
  }, [mentionQuery]);

  // ESC 停止生成 —— 与停止按钮**同一个**判定（canStop），不再维护第二套规则。
  // 弹窗内的 ESC（mention/斜杠补全在 textarea onKeyDown、Dropdown 在 document）
  // 都会 stopPropagation，事件只有未被拦截时才到达这里的 window 监听。
  useEffect(() => {
    if (!canStop) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.isComposing || e.defaultPrevented) return;
      // 待决卡（审批 / 提问）在等待用户决策时 status 仍是 streaming，但此刻
      // ESC 归卡片所有（拒绝 / 不回答并继续），不是「停掉整轮」。卡片的
      // window 监听会 preventDefault；这里再按 store 的待决态兜一层，覆盖
      // 监听注册先后差异，保证一次按键只有一种语义。上层 modal 有自己的
      // document ESC 处理（会 stopPropagation），这里同样让位。
      const s = useChat.getState().state;
      if (s?.pendingApproval || s?.pendingQuestions) return;
      if (document.querySelector(".auth-backdrop")) return;
      e.preventDefault();
      stopRef.current();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [canStop]);

  // P1-4: press "/" anywhere outside an input/textarea/contenteditable to jump
  // focus into the composer. When the textarea is already focused the keystroke
  // falls through to normal typing (slash-command prefix), so this only fires
  // from elsewhere (body, header buttons).
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
      const ae = document.activeElement as HTMLElement | null;
      if (ae && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA" || ae.isContentEditable)) return;
      e.preventDefault();
      taRef.current?.focus();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  useHostMessage("fileList", (msg) => {
    if (msg.requestId !== searchSeq.current) return;
    setMentionHits(msg.hits ?? []);
    setMentionIndex(0);
    setMentionSearching(false);
    if (mentionSearchTimer.current) {
      clearTimeout(mentionSearchTimer.current);
      mentionSearchTimer.current = null;
    }
  });

  useHostMessage("stagedFiles", (msg) => {
    // Accept late replies too: the placeholders may already have been
    // dropped by the failsafe, but the files ARE staged — settleStaging is
    // a no-op then and the real chips still land.
    settleStaging(msg.requestId);
    const failed = msg.paths.filter((p: string | null) => p === null).length;
    const staged: Array<{ id: number; name: string; path: string }> = [];
    for (const p of msg.paths) {
      if (p === null) continue;
      staged.push({ id: ++attachSeq.current, name: p.split(/[\\/]/).pop() ?? p, path: p });
    }
    if (staged.length > 0) setAttachments((prev) => [...prev, ...staged]);
    if (failed > 0) showNote(t("{0} 个文件添加失败，已跳过", failed));
  });

  useHostMessage("filesPicked", (msg) => {
    const pickedImages = msg.images.filter(
      (img: { name: string; data: string; mimeType: string }) => img.data,
    );
    if (pickedImages.length > 0) {
      const room = Math.max(0, MAX_IMAGES - imagesRef.current.length);
      const dropped = pickedImages.length - Math.min(room, pickedImages.length);
      setImages((prev) => [
        ...prev,
        ...pickedImages
          .slice(0, Math.max(0, MAX_IMAGES - prev.length))
          .map((img: { data: string; mimeType: string }) => ({ data: img.data, mimeType: img.mimeType })),
      ]);
      if (dropped > 0) {
        showNote(t("最多 {0} 张图片，已忽略 {1} 张", MAX_IMAGES, dropped), "warning");
      } else {
        showNote(t("已附加 {0} 张图片", pickedImages.length), "info");
      }
    }
    if (msg.files.length > 0) {
      setAttachments((prev) => [
        ...prev,
        ...msg.files.map((f: { name: string; path: string }) => ({
          id: ++attachSeq.current,
          name: f.name,
          path: f.path,
        })),
      ]);
    }
  });

  useHostMessage("setCodeContext", (msg) => {
    if (typeof msg.code !== "string") return;
    // Right-click "加入 iFlow 上下文": attach as a code-kind context
    // card (M2 P0-4 generalization). Re-right-clicking the same file +
    // range replaces the previous card instead of stacking duplicates.
    const card: ContextRefUi = {
      id: `ctx-${++contextSeq.current}`,
      kind: "code",
      label: msg.path,
      detail: msg.range,
      content: msg.code,
    };
    setContexts((prev) => {
      const dup = prev.findIndex((c) => c.kind === "code" && c.label === msg.path && c.detail === msg.range);
      if (dup >= 0) {
        const next = [...prev];
        next[dup] = card;
        return next;
      }
      return [...prev, card];
    });
    setMentionQuery(null);
    requestAnimationFrame(() => taRef.current?.focus());
  });

  useHostMessage("queueEdited", (msg) => {
    if (msg.requestId !== queueEditSeqGlobal.current) return;
    // M2 P0-3: an entry popped back from the queue fills the composer.
    // Guarded like enhance: never clobber fresh typing (the user may
    // have typed while the round trip ran) — drop with a note instead.
    queueEditSeqGlobal.current += 1;
    if (msg.error) {
      showNote(msg.error);
      return;
    }
    if (textRef.current.trim() !== "") {
      showNote(t("输入框已有内容，没有填入（原条目仍在）"));
      return;
    }
    setText(msg.text);
    if (msg.images?.length)
      setImages(
        msg.images.map((img: { data: string; mimeType: string }) => ({ data: img.data, mimeType: img.mimeType })),
      );
    if (msg.files?.length) {
      setAttachments(
        msg.files.map((f: { name: string; path: string }) => ({ id: ++attachSeq.current, name: f.name, path: f.path })),
      );
    }
    if (msg.contexts?.length) setContexts(msg.contexts);
    requestAnimationFrame(() => taRef.current?.focus());
  });

  useHostMessage("contextResolved", (msg) => {
    if (!pendingContextResolves.current.delete(msg.requestId)) return;
    settleContextResolve(msg.requestId);
    // M2 P0-4: a resolved @folder/@problems/@git/@url source becomes a card.
    if (msg.error) {
      showNote(msg.error);
      return;
    }
    setContexts((prev) => [
      ...prev,
      { id: `ctx-${++contextSeq.current}`, kind: msg.kind, label: msg.label, detail: msg.detail, content: msg.content },
    ]);
  });

  // M2 P0-3: streaming no longer locks the composer — Enter while generating
  // ENQUEUES the message (host-owned queue, dispatched when the turn settles).
  // The switches that would desync the agent (model/profile dropdowns,
  // attachments, enhance) keep the original mid-turn lock; only replay/init/
  // an in-flight switch block sending entirely (the host enqueue gate rejects
  // replay too, so the webview must not offer it).
  const hasPendingInteraction = Boolean(pendingApproval || pendingQuestions);
  // 远程接续是独立于 streaming 的全局冻结态（陷阱 #12：审批/提问卡刻意不受
  // streaming 门控，所以冻结必须另走一条）——覆盖模型/资料下拉、附件、enhance、
  // 发送与停止，但不碰 MessageList，转录仍可只读滚动观察远程在做什么。
  const controlsLocked = streaming || replaying || initializing || pending !== null || hasPendingInteraction || remoteTakeover;
  // 模型下拉额外跟随活跃子会话；发送 / enhance / 附件仍只看 controlsLocked。
  const modelLocked = controlsLocked || superActive;
  const sendBlocked = replaying || initializing || initIndexRunning || pending !== null || needsSetup || remoteTakeover;
  /** Enter/发送 while a real turn streams → the host queues this message. */
  const enqueueMode = streaming && !replaying && !initializing && !remoteTakeover;
  /** Optimistic switch in flight (`store.pending`, cleared by the confirming
   * snapshot or its 10s failsafe): the trigger shows a spinner instead of its
   * idle icon — the lock alone looked like a dead control. */
  const modelSwitching = pending?.kind === "model" || pending?.kind === "think";
  /** UI-audit 4.6: the trigger shows the display name (matching the menu rows);
   * an unknown / delisted id falls back to the raw id so the chip never lies
   * about what is actually selected. */
  const currentModelName =
    models.find((m) => m.id === currentModelId)?.name ??
    currentModelId ??
    models[0]?.name ??
    models[0]?.id ??
    "";

  // Slash-command popup: every command matching the typed prefix. While the
  // popup is open, Enter/Tab complete the selected command instead of sending.
  //
  // Skills are NOT CLI slash commands — the CLI exposes them through
  // `_meta.availableSkills`, and its Skill tool is model-invoked (its
  // confirmation is denied by the default approval policy), so the panel
  // resolves `/skill <name>` itself. The popup therefore lists one synthetic
  // entry per skill next to the CLI's own commands.
  const skillCommands = useMemo<SlashCommand[]>(
    () =>
      skills.map((skill) => ({
        // A name with spaces must use the colon form: `/skill pdf forms` is
        // parsed as skill `pdf` plus the instruction `forms`.
        name: skill.name.includes(" ")
          ? `${SKILL_COMMAND}:${skill.name}`
          : `${SKILL_COMMAND} ${skill.name}`,
        description: skill.description ?? null,
      })),
    [skills],
  );
  const allCommands = useMemo(
    () => [
      { name: MEMORY_CURATE_COMMAND, description: t("立即整理记忆：去重、合并，把用处不大的内容移出常用记忆（不再每轮发送）") },
      // The vendored CLI still describes /init as writing IFLOW.md, but the
      // harness now generates .iflow/index/ first and the main session writes
      // AGENTS.md. Override just that entry with the l10n-backed wording so
      // both zh and en slash menus match what /init actually does.
      ...commands.map((c) =>
        c.name === "init"
          ? { ...c, description: t("生成项目索引并创建或更新 AGENTS.md") }
          : c,
      ),
      ...skillCommands,
    ],
    [commands, skillCommands],
  );
  const cmdMatches = useMemo(() => {
    if (!text.startsWith("/") || text.includes(" ")) return [];
    const input = text.slice(1).toLowerCase();
    return allCommands.filter((c) => {
      const name = c.name.toLowerCase();
      if (name.startsWith(input)) return true;
      // A skill is also addressable by its bare name ("/pdf" → "/skill pdf",
      // "/pdf forms" → "/skill:pdf forms").
      const spacePrefix = `${SKILL_COMMAND} `;
      const colonPrefix = `${SKILL_COMMAND}:`;
      const prefix = name.startsWith(spacePrefix)
        ? spacePrefix
        : name.startsWith(colonPrefix)
          ? colonPrefix
          : null;
      if (!prefix) return false;
      return name.slice(prefix.length).startsWith(input);
    });
  }, [text, allCommands]);
  const [cmdIndex, setCmdIndex] = useState(0);
  useEffect(() => {
    setCmdIndex(0);
  }, [cmdMatches.length]);
  /** Active slash-command row — kept in a ref so keyboard navigation can
   * scroll it into view when the popup overflows. */
  const cmdActiveRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    cmdActiveRef.current?.scrollIntoView({ block: "nearest" });
  }, [cmdIndex, cmdMatches.length]);

  // Model dropdown UI state (query/highlight/open/think sub-panel) and its
  // focus/scroll effects are private to ComposerToolbar.

  // UI-audit 4.6: the inline note row was a fourth notification surface next to
  // host toasts / the error pill / the auth banner. Local notices now ride the
  // shared toast stack (store.notify), so there is one place to look; only
  // field-level validation would stay inline (the composer has none).
  const notify = useChat((s) => s.notify);
  function showNote(message: string, level: "info" | "warning" | "error" = "warning"): void {
    notify(message, level);
  }

  // M1 P1-5 Enhance Prompt — in-flight lock, original/snapshot refs and the
  // one-shot reply listener live in useComposerEnhance; the shell keeps only
  // the shared textRef/cancel ref that other handlers also read.
  const textRef = useRef(text);
  textRef.current = text;
  const cancelInflightRef = useRef<() => void>(() => {});
  const { enhancing, enhanceOriginal, enhance, cancelInflight } = useComposerEnhance({
    text,
    textRef,
    setText,
    taRef,
    controlsLocked,
    send,
    notify,
  });
  cancelInflightRef.current = cancelInflight;
  /** 面板本地指令（/memory-curate）的请求号：从保留的命名空间起自增，
   * 与记忆页按钮的 0 起计数器不重叠（回包只用于宿主 toast）。 */
  const curateSeq = useRef(MEMORY_CURATE_COMPOSER_ID_BASE);

  function addImages(files: ArrayLike<File>): void {
    const incoming = Array.from(files);
    const accepted = incoming.filter((f) => f.size <= MAX_IMAGE_BYTES);
    // Over-limit images are NOT dropped: they degrade to staged file
    // attachments, mirroring the host picker's fall-through (picked images
    // above ATTACHMENT_IMAGE_MAX_BYTES land in filesPicked.files). A large
    // screenshot thus still reaches the agent as a file path instead of
    // vanishing; addOtherFiles applies its own 50MB cap + rejection note.
    const oversized = incoming.filter((f) => f.size > MAX_IMAGE_BYTES);
    if (oversized.length > 0) {
      addOtherFiles(oversized);
      showNote(
        t("图片超过 {0}MB，已作为文件附件发送", Math.floor(MAX_IMAGE_BYTES / 1024 / 1024)),
        "warning",
      );
    }
    if (accepted.length === 0) return;
    // Slots are pure placeholders; the actual data lands by scanning for the
    // first empty slot below. Capacity is computed from the live ref so the
    // "ignored N" note reflects the real cap, not a stale render.
    const room = Math.max(0, MAX_IMAGES - imagesRef.current.length);
    setImages((prev) => {
      const remaining = Math.max(0, MAX_IMAGES - prev.length);
      return [...prev, ...accepted.slice(0, remaining).map(() => ({ data: "", mimeType: "image/*" }))];
    });
    const dropped = accepted.length - Math.min(room, accepted.length);
    if (dropped > 0) {
      showNote(t("最多 {0} 张图片，已忽略 {1} 张", MAX_IMAGES, dropped), "warning");
    } else {
      showNote(t("已附加 {0} 张图片", accepted.length), "info");
    }
    for (const file of accepted) {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result ?? "");
        const base64 = result.includes(",") ? result.slice(result.indexOf(",") + 1) : result;
        setImages((prev) => {
          const idx = prev.findIndex((img) => img.data === "");
          if (idx < 0) return prev; // over the limit or the slot was removed
          const next = [...prev];
          next[idx] = { ...next[idx]!, data: base64, mimeType: imageMime(file) };
          return next;
        });
      };
      reader.onerror = () => {
        // 读取失败不能留下一个 data 为空的破图占位：撤掉一个空槽并如实提示。
        // 与 onload 对称地取「第一个空槽」——多张图并发读时，谁先落地谁占
        // 最前面的空位，失败的那张则释放一个空位，槽数始终等于成功数。
        setImages((prev) => {
          const idx = prev.findIndex((img) => img.data === "");
          if (idx < 0) return prev; // 槽位已被移除，或已被别的读取填上
          return prev.filter((_, i) => i !== idx);
        });
        showNote(t("图片读取失败，已跳过"), "warning");
      };
      reader.readAsDataURL(file);
    }
  }

  /** Edit one image's caption in place (captions stay index-aligned with images). */
  function setImageCaption(index: number, caption: string): void {
    setImages((prev) => prev.map((img, i) => (i === index ? { ...img, caption } : img)));
  }

  function removeImage(index: number): void {
    setImages((prev) => prev.filter((_, i) => i !== index));
  }

  /** Remove a non-image attachment chip. */
  function removeAttachment(id: number): void {
    setAttachments((prev) => prev.filter((f) => f.id !== id));
  }

  /**
   * Non-image files pasted into the composer: a pasted File has no real
   * filesystem path, so hand the bytes to the host (stageFiles) and show the
   * staged file as a chip — the absolute path rides sendPrompt.files at send
   * time, where the host appends the list to the agent-facing prompt.
   */
  function addOtherFiles(files: ArrayLike<File>): void {
    const incoming = Array.from(files);
    const storable = incoming.filter((f) => f.size <= MAX_FILE_BYTES);
    const rejected = incoming.length - storable.length;
    if (rejected > 0) showNote(t("{0} 个文件超过大小上限（50MB），已跳过", rejected));
    if (storable.length === 0) return;
    const requestId = ++stageSeq.current;
    // Instant feedback: the bytes still have to be read + round-tripped through
    // the host, so show placeholder chips now instead of leaving the composer
    // unchanged for the whole round trip.
    trackStaging(requestId, storable.map((f) => f.name));
    let pending = storable.length;
    const payloads: { name: string; data: string }[] = [];
    for (const file of storable) {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result ?? "");
        payloads.push({
          name: file.name,
          data: result.includes(",") ? result.slice(result.indexOf(",") + 1) : result,
        });
        if (--pending === 0) {
          useChat.getState().send({ type: "stageFiles", requestId, files: payloads });
        }
      };
      reader.onerror = () => {
        if (--pending === 0) {
          useChat.getState().send({ type: "stageFiles", requestId, files: payloads });
        }
      };
      reader.readAsDataURL(file);
    }
  }

  const mentionToken = useMemo(() => {
    // The token being typed: from the last "@" up to the caret.
    if (mentionQuery === null || !taRef.current) return null;
    const caret = taRef.current.selectionStart ?? text.length;
    const before = text.slice(0, caret);
    const at = before.lastIndexOf("@");
    if (at < 0) return null;
    return { at, token: before.slice(at + 1) };
  }, [mentionQuery, text]);

  // --- M2 P0-4: extended @-mention sources ---------------------------------
  // "@" files (original), "@/" folders, "@problems" / "@git" / "@terminal"
  // workspace snapshots, "@url:…" web pages. Keyword/url sources resolve
  // through the host (resolveContext) and land as context cards — they never
  // expand inline into the draft.
  const mentionKind: "file" | "folder" | "url" = mentionQuery === null
    ? "file"
    : mentionQuery.trim().toLowerCase().startsWith("url:")
      ? "url"
      : mentionQuery.startsWith("/")
        ? "folder"
        : "file";
  /** Keyword source rows (@problems / @git / @terminal), shown only while the
   * token is still a prefix of the keyword — once the user types past it the
   * row disappears and plain file search takes over. */
  const KEYWORD_SOURCES: ReadonlyArray<{ kind: "problems" | "git" | "terminal"; keyword: string; icon: typeof AlertTriangle }> = [
    { kind: "problems", keyword: "problems", icon: AlertTriangle },
    { kind: "git", keyword: "git", icon: GitBranch },
    { kind: "terminal", keyword: "terminal", icon: SquareTerminal },
  ];
  const sourceActions = useMemo(() => {
    if (mentionQuery === null) return [];
    const raw = mentionQuery.trim().toLowerCase();
    if (raw.startsWith("/")) return []; // folder mode: hits only
    const rows: Array<{
      kind: "problems" | "git" | "terminal" | "url";
      keyword: string;
      icon: typeof AlertTriangle;
      label: string;
      ready: boolean;
    }> = KEYWORD_SOURCES.filter((s) => s.keyword.startsWith(raw)).map((s) => ({
      kind: s.kind,
      keyword: s.keyword,
      icon: s.icon,
      label:
        s.kind === "problems"
          ? t("工作区诊断（Problems）")
          : s.kind === "git"
            ? t("Git 状态与变更")
            : t("终端最近输出"),
      ready: raw === s.keyword,
    }));
    // The URL row is discoverable from a bare "@" too (and while typing
    // "u…url:"): list it whenever the token is still a prefix of "url:".
    if (raw.startsWith("url:") || "url:".startsWith(raw)) {
      const target = raw.startsWith("url:") ? mentionQuery.trim().slice(4).trim() : "";
      rows.push({
        kind: "url",
        keyword: "",
        icon: Globe,
        label: target || t("输入 URL 后回车附加"),
        ready: target !== "",
      });
    }
    return rows;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- KEYWORD_SOURCES 为组件内固定常量、t 为模块级稳定函数，仅 mentionQuery 变化需要重算
  }, [mentionQuery]);
  /** Rows the keyboard navigates: source actions first, then file/folder hits. */
  const popupRowCount = sourceActions.length + (mentionKind === "url" ? 0 : mentionHits.length);
  useEffect(() => {
    setMentionIndex(0);
  }, [sourceActions.length, mentionHits.length]);

  /** Mint a resolveContext request id and register it as in-flight (the
   * reply listener consumes it whenever it lands, in any order). */
  function nextContextRequestId(): number {
    const id = ++contextResolveSeq.current;
    pendingContextResolves.current.add(id);
    return id;
  }

  /** Attach a folder hit as a context card (M2 P0-4: folders are cards, not
   * inline @paths — the host builds the listing). */
  function resolveFolderContext(relPath: string): void {
    const requestId = nextContextRequestId();
    trackContextResolve(requestId, relPath);
    useChat.getState().send({
      type: "resolveContext",
      requestId,
      kind: "folder",
      query: relPath,
    });
    const ta = taRef.current;
    if (ta && mentionToken !== null) {
      const caret = ta.selectionStart ?? text.length;
      setText(text.slice(0, mentionToken.at) + text.slice(caret));
    }
    setMentionQuery(null);
    setMentionHits([]);
    requestAnimationFrame(() => taRef.current?.focus());
  }

  /** Attach @problems / @git / @terminal as a context card (token consumed). */
  function resolveKeywordContext(kind: "problems" | "git" | "terminal"): void {
    const requestId = nextContextRequestId();
    trackContextResolve(
      requestId,
      kind === "problems"
        ? t("工作区诊断（Problems）")
        : kind === "git"
          ? t("Git 状态与变更")
          : t("终端最近输出"),
    );
    useChat.getState().send({
      type: "resolveContext",
      requestId,
      kind,
      query: "",
    });
    const ta = taRef.current;
    if (ta && mentionToken !== null) {
      const caret = ta.selectionStart ?? text.length;
      setText(text.slice(0, mentionToken.at) + text.slice(caret));
    }
    setMentionQuery(null);
    setMentionHits([]);
    requestAnimationFrame(() => taRef.current?.focus());
  }

  /** Attach @url:<target> as a context card (host fetches + extracts text).
   * With no target yet (row picked from a bare "@"), seed the draft with
   * "@url:" and keep the popup in URL mode instead of silently doing nothing. */
  function attachUrlContext(): void {
    const target = mentionQuery!.trim().slice(4).trim();
    if (!target) {
      const ta = taRef.current;
      if (!ta || mentionToken === null) return;
      const caret = ta.selectionStart ?? text.length;
      const { at } = mentionToken;
      const next = `${text.slice(0, at)}@url:${text.slice(caret)}`;
      setText(next);
      setMentionHits([]);
      const pos = at + 5;
      requestAnimationFrame(() => {
        ta.focus();
        ta.setSelectionRange(pos, pos);
        updateMentionFromCaret(next);
      });
      return;
    }
    const requestId = nextContextRequestId();
    trackContextResolve(requestId, target);
    useChat.getState().send({
      type: "resolveContext",
      requestId,
      kind: "url",
      query: target,
    });
    const ta = taRef.current;
    if (ta && mentionToken !== null) {
      const caret = ta.selectionStart ?? text.length;
      setText(text.slice(0, mentionToken.at) + text.slice(caret));
    }
    setMentionQuery(null);
    setMentionHits([]);
    requestAnimationFrame(() => taRef.current?.focus());
  }

  function updateMentionFromCaret(value: string): void {
    const ta = taRef.current;
    if (!ta) return;
    const caret = ta.selectionStart ?? value.length;
    const before = value.slice(0, caret);
    const at = before.lastIndexOf("@");
    if (at >= 0 && !/\s/.test(before.slice(at + 1))) {
      setMentionQuery(before.slice(at + 1));
    } else {
      setMentionQuery(null);
    }
  }

  function insertMention(relPath: string): void {
    const ta = taRef.current;
    if (!ta || mentionToken === null) return;
    const caret = ta.selectionStart ?? text.length;
    const { at } = mentionToken;
    const next = `${text.slice(0, at)}@${relPath} ${text.slice(caret)}`;
    setText(next);
    setMentionQuery(null);
    setMentionHits([]);
    requestAnimationFrame(() => {
      const pos = at + relPath.length + 2;
      ta.focus();
      ta.setSelectionRange(pos, pos);
    });
  }

  function submit() {
    const value = text.trim();
    const hasPayload = value !== "" || images.length > 0 || attachments.length > 0 || contexts.length > 0;
    if (!hasPayload || sendBlocked) return;
    // The draft is gone once sent — a rewrite still in flight would
    // ghost-fill the cleared composer, so cancel it first.
    cancelInflightRef.current();
    // 面板本地指令：/memory-curate 直接触发宿主整理，绝不作为提示词发给模型
    // （CLI 会把未知 / 指令当成 unknown command，模型根本看不到正文）。
    // 带参数同样拦截：该指令不接受参数，正文无处可去，只能丢弃并说明。
    // 附件不参与这个指令：带图/带文件时也要拦截，否则字面指令会落到模型；
    // 明确告知这些附件未被发送，并一并清掉，避免它们漂到下一条消息。
    if (isMemoryCurateInvocation(value)) {
      send({ type: "curateMemoryNow", requestId: ++curateSeq.current });
      const hadPayload = images.length > 0 || attachments.length > 0 || contexts.length > 0;
      const hadArgs = memoryCurateArgs(value) !== "";
      setText("");
      setImages([]);
      setAttachments([]);
      setContexts([]);
      setMentionQuery(null);
      setHistIndex(-1);
      histDraft.current = null;
      histEntryRef.current = null;
      editedRecall.current = false;
      // 提示按「附件优先，参数追加」合并：两样都有时两件事都要说到。
      showNote(
        hadPayload
          ? hadArgs
            ? t("已触发记忆整理；该指令不接受附件，附带的图片/文件/上下文未发送，也不接受参数")
            : t("已触发记忆整理；该指令不接受附件，附带的图片/文件/上下文未发送")
          : hadArgs
            ? t("该指令不接受参数，已按整理记忆执行")
            : t("已触发记忆整理，完成后会提示结果"),
        "info",
      );
      return;
    }
    // 只发送真的带数据的图片；说明必须与之一一对应（占位槽没有 data，
    // 不能把它的说明错位给下一张）。
    const sentImages = images.filter((img) => img.data);
    const sentCaptions = sentImages.map((img) => (img.caption ?? "").trim());
    const hasCaptions = sentCaptions.some((caption) => caption !== "");
    send({
      type: "sendPrompt",
      text:
        value ||
        (contexts.length > 0
          ? t("（见附带的上下文）")
          : attachments.length > 0
            ? t("（见附件）")
            : t("（见附图）")),
      images: sentImages.length > 0 ? sentImages : undefined,
      imageCaptions: sentImages.length > 0 && hasCaptions ? sentCaptions : undefined,
      files: attachments.length > 0 ? attachments.map(({ name, path }) => ({ name, path })) : undefined,
      contexts: contexts.length > 0 ? contexts : undefined,
    });
    setText("");
    setImages([]);
    setAttachments([]);
    setContexts([]);
    setMentionQuery(null);
    setHistIndex(-1);
    histDraft.current = null;
    histEntryRef.current = null;
    editedRecall.current = false;
  }

  // --- ↑/↓ prompt-history recall (shell style) ------------------------------
  // State, the session-reset effect and the recall algorithm live in
  // useComposerHistory; the shell still reads prompts imperatively and closes
  // the @-mention popup when a recalled entry fills the textarea.
  const activeSessionId = useChat((s) => s.state?.activeSessionId ?? null);
  /** Newest-first user prompts of the current session (deduped upstream). */
  function getUserHistory(): string[] {
    const blocks = useChat.getState().state?.blocks ?? [];
    return collectUserPromptTexts(blocks).reverse();
  }
  /** Recall writes the textarea directly (no onChange), so the @-mention
   * popup — driven by `mentionQuery` — would keep stale hits on screen. */
  function closeMention(): void {
    setMentionQuery(null);
    setMentionHits([]);
  }
  const {
    histIndex,
    setHistIndex,
    histDraft,
    histEntryRef,
    editedRecall,
    recallHistory,
  } = useComposerHistory({
    taRef,
    text,
    mentionQuery,
    setText,
    closeMention,
    getUserHistory,
    activeSessionId,
    onSessionChange: () => cancelInflightRef.current(),
  });

  // P0-4: empty-state example chips fill the composer through the store.
  // Never clobber a typed draft (same discipline as the queue-edit round
  // trip) — the request is consumed either way so a later click can re-fire.
  const draftRequest = useChat((s) => s.composerDraftRequest);
  useEffect(() => {
    if (!draftRequest) return;
    if (textRef.current.trim() !== "") {
      useChat.getState().clearDraftRequest(draftRequest.seq);
      return;
    }
    setText(draftRequest.text);
    useChat.getState().clearDraftRequest(draftRequest.seq);
    requestAnimationFrame(() => {
      const ta = taRef.current;
      if (!ta) return;
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
    });
  }, [draftRequest]);

  return (
    <div
      ref={rootRef}
      className={`acrylic @container relative z-20 flex flex-col shrink-0 border-t p-3 transition-all duration-200 ${
        remoteTakeover ? "overflow-hidden" : ""
      } ${dragOver ? "border-primary/60 bg-primary/5" : "border-border"}`}
      style={{ height: remoteTakeover ? undefined : (height ?? undefined), boxShadow: "var(--shadow-stage)" }}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      {/* Top-edge drag handle to resize the composer height. */}
      <div
        className="absolute inset-x-0 top-0 z-20 h-1.5 cursor-row-resize hover:bg-primary/30"
        title={t("拖拽调整高度")}
        onMouseDown={startResize}
      />
      {/* M2 P0-3: queued-message strip (own subscription to state.queue). */}
      <QueueStrip />
      {dragOver && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center rounded-lg bg-primary/5 text-ui-label font-medium text-primary">
          {t("拖放文件以添加附件")}
        </div>
      )}
      <ComposerWorkspaceRoots workspaceRoots={workspaceRoots} send={send} />
      <ComposerAttachments
        attachments={attachments}
        staging={staging}
        onRemoveAttachment={removeAttachment}
      />
      {/* M2 P0-4 context sources: right-click selection + @folder/@problems/
          @git/@url; the host assembles every card into a titled fenced section
          ahead of the typed text at send time.
          UI-audit 4.6: collapsed to one-line chips (icon + name + range + size)
          — the raw <pre> used to dominate the composer once a few sources were
          attached. Click a chip for the preview; at most CONTEXT_CHIP_MAX chips
          show, the rest fold into "+N". */}
      {(contexts.length > 0 || resolvingContexts.length > 0) && (
        <div className="mb-2 flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {resolvingContexts.map((r) => (
              <span
                key={`resolve-${r.id}`}
                className="inline-flex max-w-full items-center gap-1 rounded-lg border border-dashed border-border bg-surface/80 px-1.5 py-0.5 text-ui-caption text-muted-foreground shadow-card"
                title={r.label}
                aria-label={t("解析中…")}
              >
                <Loader2 className="size-3.5 shrink-0 animate-spin text-primary" />
                <span className="shrink-0">{t("解析中…")}</span>
                <span className="max-w-[150px] truncate font-mono text-ui-micro" title={r.label}>
                  {r.label}
                </span>
              </span>
            ))}
            {(showAllContexts ? contexts : contexts.slice(0, CONTEXT_CHIP_MAX)).map((c) => {
              const Icon = contextIcon(c.kind);
              const open = expandedContextId === c.id;
              return (
                <span
                  key={c.id}
                  className={`inline-flex max-w-full items-center gap-0.5 rounded-lg border bg-surface/80 py-0.5 pl-1.5 pr-0.5 text-ui-caption shadow-card transition-colors ${
                    open ? "border-primary/50" : "border-border hover:bg-surface-2"
                  }`}
                >
                  <Button
                    variant="ghost"
                    size="sm"
                    className="min-w-0"
                    aria-expanded={open}
                    title={open ? t("收起") : t("展开上下文")}
                    onClick={() => setExpandedContextId(open ? null : c.id)}
                  >
                    <Icon className="size-3.5 shrink-0 text-primary" />
                    <span className="max-w-[150px] truncate font-mono" title={c.label}>
                      {c.label}
                    </span>
                    {c.detail && (
                      <span className="shrink-0 rounded border border-border bg-surface px-1 font-mono text-ui-micro text-muted-foreground">
                        {c.detail}
                      </span>
                    )}
                    <span className="shrink-0 font-mono text-ui-micro tabular-nums text-muted-foreground/80">
                      {t("{0} 字符", c.content.length.toLocaleString())}
                    </span>
                    <ChevronDown
                      className={`size-3 shrink-0 text-muted-foreground transition-transform duration-150 ${open ? "rotate-180" : ""}`}
                    />
                  </Button>
                  <IconButton
                    icon={<X className={ICON_INLINE} />}
                    label={t("移除")}
                    size="sm"
                    tone="danger"
                    onClick={() => removeContext(c.id)}
                  />
                </span>
              );
            })}
            {contexts.length > CONTEXT_CHIP_MAX && (
              <Button
                variant="canvas"
                size="sm"
                className="shrink-0 font-mono"
                title={showAllContexts ? t("收起") : t("展开全部 {0} 张上下文卡", contexts.length)}
                onClick={() => setShowAllContexts((v) => !v)}
              >
                {showAllContexts ? t("收起") : `+${contexts.length - CONTEXT_CHIP_MAX}`}
              </Button>
            )}
          </div>
          {expandedContext && (
            <div className="code-context-card overflow-hidden rounded-lg border border-border bg-editor shadow-card">
              <div className="flex items-center gap-1.5 border-b border-border/70 bg-surface/60 px-2.5 py-1.5">
                {(() => {
                  const Icon = contextIcon(expandedContext.kind);
                  return <Icon className="size-3.5 shrink-0 text-primary" />;
                })()}
                <span className="truncate font-mono text-ui-caption text-foreground" title={expandedContext.label}>
                  {expandedContext.label}
                </span>
                <IconButton
                  icon={<ChevronDown className={`${ICON_INLINE} rotate-180`} />}
                  label={t("收起")}
                  size="sm"
                  className="ml-auto"
                  onClick={() => setExpandedContextId(null)}
                />
              </div>
              {expandedContext.kind === "code" ? (
                <pre className="max-h-40 overflow-auto px-2.5 py-2 font-mono text-ui-caption leading-[1.6] text-foreground/90">
                  {expandedContext.content}
                </pre>
              ) : (
                <pre className="max-h-24 overflow-auto whitespace-pre-wrap px-2.5 py-1.5 font-mono text-ui-caption leading-[1.55] text-muted-foreground">
                  {expandedContext.content}
                </pre>
              )}
            </div>
          )}
        </div>
      )}
      <ComposerImagePreviews
        images={images}
        onSetImageCaption={setImageCaption}
        onRemoveImage={removeImage}
      />

      <ComposerSlashMenu
        matches={cmdMatches}
        activeIndex={cmdIndex}
        activeRef={cmdActiveRef}
        onPick={(name) => {
          setText(`/${name} `);
          taRef.current?.focus();
        }}
      />

      <ComposerMentionMenu
        mentionQuery={mentionQuery}
        sourceActions={sourceActions as MentionSourceAction[]}
        mentionKind={mentionKind}
        mentionHits={mentionHits}
        mentionIndex={mentionIndex}
        mentionActiveRef={mentionActiveRef}
        mentionSearching={mentionSearching}
        onSource={(kind) => {
          if (kind === "url") attachUrlContext();
          else resolveKeywordContext(kind);
        }}
        onHit={(path) => {
          if (mentionKind === "folder") resolveFolderContext(path);
          else insertMention(path);
        }}
      />

      <ComposerSuggestions
        suggestions={suggestions}
        suggestionsLoading={suggestionsLoading}
        suggestionsHidden={suggestionsHidden}
        remoteTakeover={remoteTakeover}
        onDismiss={() => setSuggestionsHidden(true)}
        onApply={applySuggestion}
      />

      <div className={`flex min-h-0 flex-1 flex-col transition-all duration-300 ${
        remoteTakeover ? "" : "rounded-lg border border-border bg-editor/60 shadow-card focus-within:border-primary/50 focus-within:shadow-focus"
      }`}>
        <textarea
          ref={taRef}
          value={text}
          readOnly={remoteTakeover}
          placeholder={enqueueMode ? t("排队发送（Enter）") : t("向 iFlow 提问…")}
          rows={Math.min(6, Math.max(2, text.split("\n").length))}
          className={`min-h-0 w-full flex-1 resize-none bg-transparent px-3 text-ui-body leading-relaxed text-foreground outline-none placeholder:text-muted-foreground/80 transition-all duration-200 ${
            remoteTakeover ? "max-h-0 overflow-hidden py-0 opacity-0 pointer-events-none" : "max-h-[420px] py-3 opacity-100"
          }`}
          onChange={(e) => {
            if (histIndex >= 0 && e.target.value !== histEntryRef.current) {
              setHistIndex(-1);
              histDraft.current = null;
              histEntryRef.current = null;
              editedRecall.current = true;
            }
            setText(e.target.value);
            updateMentionFromCaret(e.target.value);
          }}
          onPaste={(e) => {
            const files = Array.from(e.clipboardData?.files ?? []);
            if (files.length === 0) return; // plain text paste: let it through
            e.preventDefault();
            const imgs = files.filter(isImageFile);
            const others = files.filter((f) => !isImageFile(f));
            if (imgs.length > 0) addImages(imgs);
            if (others.length > 0) addOtherFiles(others);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing || e.key === "Process" || e.keyCode === 229) return;
            if (cmdMatches.length > 0) {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setCmdIndex((i) => Math.min(cmdMatches.length - 1, i + 1));
                return;
              }
              if (e.key === "ArrowUp") {
                e.preventDefault();
                setCmdIndex((i) => Math.max(0, i - 1));
                return;
              }
              if (e.key === "Enter" || e.key === "Tab") {
                e.preventDefault();
                // 完整输入了面板本地指令时直接执行；其余情况仍是补全。
                if (e.key === "Enter" && isMemoryCurateCommand(text)) {
                  submit();
                  return;
                }
                setText(`/${cmdMatches[cmdIndex]!.name} `);
                return;
              }
              // 斜杠弹窗打开时 ESC 只吞掉按键（弹窗由输入内容驱动，无独立
              // 关闭态），阻止冒泡到 window 的「ESC 停止生成」。
              if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                return;
              }
            }
            if (mentionQuery !== null) {
              if (e.key === "ArrowDown" && popupRowCount > 0) {
                e.preventDefault();
                setMentionIndex((i) => Math.min(popupRowCount - 1, i + 1));
                return;
              }
              if (e.key === "ArrowUp" && popupRowCount > 0) {
                e.preventDefault();
                setMentionIndex((i) => Math.max(0, i - 1));
                return;
              }
              if ((e.key === "Enter" || e.key === "Tab") && popupRowCount > 0) {
                e.preventDefault();
                const srcCount = sourceActions.length;
                if (mentionIndex < srcCount) {
                  const a = sourceActions[mentionIndex]!;
                  if (a.kind === "url") attachUrlContext();
                  else resolveKeywordContext(a.kind);
                } else {
                  const hit = mentionHits[mentionIndex - srcCount];
                  if (hit) {
                    if (mentionKind === "folder") resolveFolderContext(hit.path);
                    else insertMention(hit.path);
                  }
                }
                return;
              }
              // 弹窗开着（含无匹配）时 ESC 只关闭弹窗，不触发停止生成。
              if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                setMentionQuery(null);
                return;
              }
            }
            // History recall: never while an IME composition is open (the
            // arrows belong to the candidate picker) or mid-@-mention.
            if (e.key === "ArrowUp" && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey && recallHistory(-1)) {
              e.preventDefault();
              return;
            }
            if (e.key === "ArrowDown" && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey && recallHistory(1)) {
              e.preventDefault();
              return;
            }
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
        />
      <ComposerToolbar
        models={models}
        currentModelId={currentModelId}
        thinkLevel={thinkLevel}
        thinkUnsupported={thinkUnsupported}
        modelLocked={modelLocked}
        modelSwitching={modelSwitching}
        currentModelName={currentModelName}
        beginPending={beginPending}
        send={send}
        efficiencyMode={efficiencyMode}
        updateHostSetting={updateHostSetting}
        qqEnabled={qqEnabled}
        remoteTakeover={remoteTakeover}
        takeoverConfirmOpen={takeoverConfirmOpen}
        setTakeoverConfirmOpen={setTakeoverConfirmOpen}
        enhancing={enhancing}
        textAvailable={text.trim() !== ""}
        enhanceAvailable={enhanceOriginal.current !== null}
        controlsLocked={controlsLocked}
        sendBlocked={sendBlocked}
        canStop={canStop}
        stopPending={stopPending}
        compressPending={compressPending}
        compressBlocked={compressBlocked}
        enqueueMode={enqueueMode}
        hasPayload={text.trim() !== "" || images.length > 0 || attachments.length > 0 || contexts.length > 0}
        onEnhance={enhance}
        onPickAttachments={() => send({ type: "pickAttachments" })}
        onCompress={compressNow}
        onStop={stopGeneration}
        onSubmit={submit}
      />
      </div>
    </div>
  );
}
