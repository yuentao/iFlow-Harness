import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Brain,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleDot,
  Columns2,
  Copy,
  Eye,
  FilePen,
  FileText,
  FolderInput,
  Globe,
  GitFork,
  Loader2,
  ArrowDown,
  Bot,
  History,
  ListOrdered,
  Square,
  Pencil,
  Play,
  Plug,
  RefreshCw,
  Search,
  Sparkles,
  SquareTerminal,
  Trash2,
  Undo2,
  Wrench,
  X,
  XCircle,
  Info,
  Zap,
} from "lucide-react";
import type {
  Block,
  CheckpointUi,
  PreInjectedContext,
  SessionState,
  SubAgentBlock,
  ThoughtBlock,
  ToolBlock,
} from "../../../shared/messages";
import { MAX_TOOL_OUTPUT_DISPLAY_CHARS, splitSystemPromptSections } from "../../../shared/messages";
import { injectedCategoryCounts } from "../../../shared/messages";
import { useShallow } from "zustand/react/shallow";
import { useChat, type ToastItem } from "../store";
import { t } from "../i18n";
import { initializingLabel } from "../initializing-label";
import { ErrorBoundary } from "./ErrorBoundary";
import { InitIndexCard, useInitIndexProgress } from "./InitIndexCard";
import { Markdown, copyText } from "./Markdown";
import { AssistantText, SuperActionsToolCallCard, SuperToolCallCard } from "./SuperDirectiveCard";
import { DiffView } from "./DiffView";
import { TurnChanges } from "./TurnChanges";
import { canReviewTurn, turnsWithChanges } from "../../../shared/turn-changes";
import { classifySuperToolName, resolveSuperToolCallKind } from "../../../shared/super-tool-call";
import { Button, Chip, ConfirmDialog, CountdownSeconds, FileRef, FloatChip, FloatPill, ICON_INLINE, IconButton, ImageLightbox, TextArea, ToastStack } from "./ui";
import logo from "../assets/iflow.svg";

/** How long the copy action keeps its "已复制" state before reverting. */
const COPY_FEEDBACK_MS = 2000;

/**
 * Copy feedback for the transcript's copy affordances (tool output / user
 * message / assistant message). The three call sites used to fire
 * `void copyText(...)` — success and failure looked identical, so a clipboard
 * denial (webview without clipboard permission) silently did nothing.
 *
 * Success flips the icon to Check for COPY_FEEDBACK_MS (same language as the
 * markdown code-block copy button); failure raises one error toast. A second
 * copy inside the window restarts the timer instead of stacking state.
 */
function useCopied(): { copied: boolean; copy: (text: string) => void } {
  const notify = useChat((s) => s.notify);
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const copy = useCallback(
    (text: string) => {
      // copyText can THROW synchronously (no clipboard API + no
      // document.execCommand in older webviews) — route that through the same
      // rejection branch as a denied writeText.
      Promise.resolve()
        .then(() => copyText(text))
        .then(
          () => {
            if (timer.current) clearTimeout(timer.current);
            setCopied(true);
            timer.current = setTimeout(() => {
              timer.current = null;
              setCopied(false);
            }, COPY_FEEDBACK_MS);
          },
          () => notify(t("复制失败"), "error"),
        );
    },
    [notify],
  );
  return { copied, copy };
}

const KIND_ICON: Record<string, typeof Eye> = {
  read: Eye,
  edit: FilePen,
  delete: Trash2,
  move: FolderInput,
  search: Search,
  execute: Zap,
  think: Brain,
  fetch: Globe,
  other: Wrench,
};

type ToolPresentation = {
  label: string;
  description: string;
  icon: typeof Eye;
  accent: string;
};

const TOOL_PRESENTATIONS: Record<string, ToolPresentation> = {
  skill: { label: "技能任务", description: "调用一项专用能力", icon: Brain, accent: "skill" },
  read_file: { label: "读取文件", description: "查看文件内容", icon: Eye, accent: "read" },
  search_file_content: { label: "搜索文件", description: "在文件内容中查找信息", icon: Search, accent: "search" },
  run_shell_command: { label: "执行命令", description: "在工作区运行一条命令", icon: Zap, accent: "execute" },
  write_file: { label: "写入文件", description: "创建或更新文件内容", icon: FilePen, accent: "write" },
  replace: { label: "替换内容", description: "按指定内容修改文件", icon: FileText, accent: "edit" },
  readcommandoutput: { label: "读取命令结果", description: "查看命令执行后的输出", icon: FileText, accent: "output" },
  image_read: { label: "分析图片", description: "读取并理解图片内容", icon: Globe, accent: "image" },
};

function normalizeToolName(name: string): string {
  return name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

/**
 * MCP tools arrive on the wire fully qualified as `serverName__toolName`
 * (Wire behavior, probed CLI 0.5.19 bundle: `asFullyQualifiedTool()` builds
 * `${serverName}__${serverToolName}` and the registry keys by that name).
 * Built-in tools never carry a double underscore, so the separator is an
 * unambiguous discriminator — the card gets its own icon/accent instead of
 * hiding behind the generic "工具操作" fallback.
 */
function mcpToolParts(toolName: string): { server: string; tool: string } | null {
  const sep = toolName.indexOf("__");
  if (sep <= 0 || sep >= toolName.length - 2) return null;
  return { server: toolName.slice(0, sep), tool: toolName.slice(sep + 2) };
}

function toolPresentation(block: ToolBlock): ToolPresentation {
  const exact = TOOL_PRESENTATIONS[normalizeToolName(block.toolName)];
  if (exact) return {
    ...exact,
    label: t(exact.label),
    description: t(exact.description),
  };
  const mcp = mcpToolParts(block.toolName);
  if (mcp) return {
    // The tool's own name is the label (dynamic, not an i18n key); the
    // owning server rides in the subtitle so users can audit WHICH
    // external MCP answered — e.g. firecrawl vs exa web fetchers.
    label: mcp.tool,
    description: `${t("MCP 外部工具")} · ${mcp.server}`,
    icon: Plug,
    accent: "mcp",
  };
  const kind = block.toolKind.toLowerCase();
  const fallback = {
    label: kind === "read" ? "读取内容" : kind === "edit" ? "编辑内容" : kind === "search" ? "搜索内容" : kind === "execute" ? "执行操作" : "工具操作",
    description: "正在处理一项工具任务",
    icon: KIND_ICON[kind] ?? Wrench,
    accent: kind || "other",
  };
  return { ...fallback, label: t(fallback.label), description: t(fallback.description) };
}

/**
 * 内置 `super-agent` 工具调用的渲染分派。
 *
 * wire 实证（vendor/iflow-fork/bundle/super-agent-loader.cjs）：
 * `TOOL_NAME = "super-agent"`，标题由 `getDescription()` 给成
 * `Delegate N tasks`。`tool_call` / `tool_call_update` 仍照常进 store 成为
 * `ToolBlock`（宿主也照常消费并派发子会话）；这里只决定它不再走通用 ToolCard。
 *
 * 判定复用宿主侧的同一组纯函数（`classifySuperToolName` /
 * `resolveSuperToolCallKind`），两边口径不可能漂移：
 *  - `super-agent-actions` 名字 → 子会话操作卡；
 *  - `super-agent`（含命名空间形态 `iflow__super-agent`）带「有 actions、
 *    无 tasks」载荷 → 宿主已纠偏执行动作，渲染也必须走同一张操作卡；
 *  - 其余 dispatch → 委派卡；
 *  - `super-agent-guard` 这类近似名一律落空。
 */
function isSuperAgentActionsTool(block: ToolBlock): boolean {
  const name = (block.toolName || "").trim();
  if (!name) return false;
  const kind = classifySuperToolName(name);
  if (kind === "actions") return true;
  return kind === "dispatch" && resolveSuperToolCallKind(kind, block.input) === "actions";
}

function isSuperAgentDispatchTool(block: ToolBlock): boolean {
  const name = (block.toolName || "").trim();
  return name !== "" && classifySuperToolName(name) === "dispatch";
}

/**
 * Animated collapsible body: keeps children mounted and animates height via
 * the CSS grid-rows 0fr→1fr trick (no JS measurement, smooth both ways).
 */
function Collapse({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <div className="collapse-wrap" data-open={open}>
      <div className="collapse-inner">{children}</div>
    </div>
  );
}

/** Chevron that rotates with the collapse state. */
function Caret({ open, className = "size-3" }: { open: boolean; className?: string }) {
  return (
    <ChevronDown
      className={`${className} shrink-0 transition-transform duration-300 ${open ? "" : "-rotate-90"}`}
    />
  );
}

/**
 * Card chrome for transcript blocks. `card` (default) is the main transcript
 * surface: bordered card, card background, shadow, entrance animation. `flat`
 * is the Super Agent live pane: no frame / fill / shadow — rows are separated
 * by a hairline on the list container instead, so a child session's stream
 * reads as a log rather than a stack of cards.
 */
export type BlockChrome = "card" | "flat";

function StatusChip({
  status,
  flat = false,
}: {
  status: ToolBlock["status"];
  flat?: boolean;
}) {
  // Re-mounting the chip on status changes keeps the transition noticeable
  // without animating the card contents or moving the audit details.
  const chip = useMemo(() => {
    if (status === "completed")
      return (
        <Chip tone="success" className="chip-in">
          <Check className="size-2.5" /> {t("已完成")}
        </Chip>
      );
    if (status === "failed")
      return (
        <Chip tone="danger" className="chip-in">
          <X className="size-2.5" /> {t("失败")}
        </Chip>
      );
    if (status === "pending")
      return (
        <Chip tone="muted" className="chip-in">
          <CircleDot className="size-2.5" /> {t("等待执行")}
        </Chip>
      );
    return (
      <Chip tone="primary" className="chip-in">
        <Loader2 className="size-2.5 animate-spin" /> {t("执行中")}
      </Chip>
    );
  }, [status]);
  if (flat) {
    // Flat chrome: one caption line, no chip fill or border — the colour
    // carries the state, the words carry the meaning.
    const tone =
      status === "completed"
        ? "text-success"
        : status === "failed"
          ? "text-destructive"
          : status === "pending"
            ? "text-muted-foreground"
            : "text-primary";
    const label =
      status === "completed"
        ? t("已完成")
        : status === "failed"
          ? t("失败")
          : status === "pending"
            ? t("等待执行")
            : t("执行中");
    return <span className={`text-ui-caption ${tone}`}>{label}</span>;
  }
  return <span key={status} className="inline-flex">{chip}</span>;
}

function OutputDetails({
  output,
  truncatedChars,
  blockId,
  live = false,
  chrome = "card",
  evicted = false,
}: {
  output: string;
  truncatedChars?: number;
  /** Stable block id (P4) — enables the host-side full-output export. */
  blockId?: string;
  /** Tool still running with streamed output (long-running shell command). */
  live?: boolean;
  /** Surface style inherited from the containing block. `flat` (Super Agent
   * live pane) drops the framed code box and the transcript-only copy/export
   * actions — the row keeps its status line and the output text only. */
  chrome?: BlockChrome;
  /** The webview released this block's heavy payload (long-session memory
   * trim, pitfall #27). The HOST keeps the full record, so the output is
   * still recoverable through the export affordance. */
  evicted?: boolean;
}) {
  const flat = chrome === "flat";
  const send = useChat((s) => s.send);
  const { copied, copy } = useCopied();
  const [open, setOpen] = useState(false);
  // Collapse keeps its children MOUNTED for the height animation — so a
  // folded tool output used to pin its whole text (up to 64K chars) in the
  // DOM forever, dozens of cards deep inside the mount window (long-session
  // renderer bloat, 2026-10). Mount the body on first open only; afterwards
  // it stays mounted so the close animation still plays. Never opened =
  // zero DOM beyond the toggle row.
  const [openedOnce, setOpenedOnce] = useState(false);
  // A running command's output arrives as ~1s tool_call_update frames; show it
  // without a click (and follow the tail), but only auto-open once — a manual
  // collapse must stick.
  const autoOpened = useRef(false);
  const bodyRef = useRef<HTMLPreElement | null>(null);
  useEffect(() => {
    if (!live || autoOpened.current || !output) return;
    autoOpened.current = true;
    setOpenedOnce(true);
    setOpen(true);
  }, [live, output]);
  useEffect(() => {
    if (!live || !open) return;
    const el = bodyRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [live, open, output]);
  if (!output) {
    // The payload was released on the webview side (long-session memory trim)
    // — the HOST still holds the full output, so the recovery exit is the
    // host-side export. Without it the card would only say 「内容已释放」 and
    // the output would be unreachable from the UI.
    if (!evicted || flat || !blockId) return null;
    return (
      <div className="flex items-center gap-3 px-3 pb-1.5 text-ui-caption">
        <button
          className="text-muted-foreground hover:text-foreground"
          onClick={() => send({ type: "exportToolOutput", blockId })}
        >
          {t("查看完整输出")}
        </button>
      </div>
    );
  }
  // 3.5 ②: the store keeps up to 512K chars; render at most the display cap
  // so one monster output cannot balloon the DOM (pitfall #27). Everything
  // stored — including what this pane cuts — stays recoverable via the
  // copy-full / open-as-file row below.
  const overDisplayCap = output.length > MAX_TOOL_OUTPUT_DISPLAY_CHARS;
  const display = overDisplayCap ? output.slice(0, MAX_TOOL_OUTPUT_DISPLAY_CHARS) : output;
  const truncated =
    truncatedChars && truncatedChars > 0 ? (
      <span className="ml-1.5 shrink-0 font-mono text-ui-caption text-warning">
        {t("已截断 {0} 字符", truncatedChars.toLocaleString())}
      </span>
    ) : null;
  const recoverRow =
    truncatedChars || overDisplayCap ? (
      <div className={`flex items-center gap-3 pb-1.5 text-ui-caption ${flat ? "px-2" : "px-3"}`}>
        {overDisplayCap && !truncatedChars && (
          <span className="font-mono text-muted-foreground">
            {t("为省内存只显示前 {0} 字符", MAX_TOOL_OUTPUT_DISPLAY_CHARS.toLocaleString())}
          </span>
        )}
        {/* Copy / full-output export are main-transcript affordances; the
            read-only live pane keeps only the truncation note. */}
        {!flat && (
          <button
            className="flex items-center gap-1 text-muted-foreground hover:text-foreground"
            title={copied ? t("已复制") : t("复制全部")}
            onClick={() => copy(output)}
          >
            {copied && <Check className="size-3 text-primary" />}
            {copied ? t("已复制") : t("复制全部")}
          </button>
        )}
        {!flat && blockId && (
          <button
            className="text-muted-foreground hover:text-foreground"
            onClick={() => send({ type: "exportToolOutput", blockId })}
          >
            {t("查看完整输出")}
          </button>
        )}
      </div>
    ) : null;
  // Fewer than 3 lines: show inline — a toggle around two short lines is
  // chrome, not utility. The fold only pays off once content is tall.
  const lineCount = output.trimEnd().split("\n").length;
  if (lineCount < 3) {
    return (
      <>
        <pre
          ref={bodyRef}
          className={
            flat
              ? "mb-1 max-h-64 overflow-auto px-2 py-1 font-mono text-ui-caption leading-relaxed text-muted-foreground"
              : "mx-3 mb-3 max-h-64 overflow-auto rounded-lg border border-border/60 bg-editor px-3 py-2 font-mono text-ui-caption leading-relaxed text-muted-foreground"
          }
        >
          {display}
          {truncated}
        </pre>
        {recoverRow}
      </>
    );
  }
  return (
    <>
      <button
        onClick={() => {
          setOpenedOnce(true);
          setOpen((v) => !v);
        }}
        className={`flex w-full items-center gap-1.5 text-left text-ui-caption text-muted-foreground hover:text-foreground ${
          flat ? "px-2 py-1" : "border-t border-border/60 px-3 py-1.5"
        }`}
      >
        <Caret open={open} />
        {live && <span className="size-1.5 animate-pulse rounded-full bg-primary" aria-hidden />}
        {live ? t("实时输出") : t("操作输出")}
        {truncated}
      </button>
      {recoverRow}
      <Collapse open={open}>
        {openedOnce && (
          <pre
            ref={bodyRef}
            className={
              flat
                ? "mb-1 max-h-64 overflow-auto px-2 py-1 font-mono text-ui-caption leading-relaxed text-muted-foreground"
                : "mx-3 mb-3 max-h-64 overflow-auto rounded-lg border border-border/60 bg-editor px-3 py-2 font-mono text-ui-caption leading-relaxed text-muted-foreground"
            }
          >
            {display}
          </pre>
        )}
      </Collapse>
    </>
  );
}

/**
 * The tool's concrete invocation args (shell command line / params JSON) so
 * users can audit WHAT ran, not just which tool ran. Structured JSON renders
 * as a param list; anything else (a shell command, free-form text) stays laid
 * open verbatim — the folded raw-JSON body is gone (issue #166).
 * Skipped when the card title already carries the full command verbatim
 * (CLI's "Running: <cmd>" titles) — no point duplicating it.
 */
function summarizeToolInput(input: string): { label: string; value: string }[] | null {
  try {
    const parsed: unknown = JSON.parse(input);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const record = parsed as Record<string, unknown>;
    const preferred = ["absolute_path", "path", "pattern", "context", "offset", "limit", "oldText", "newText", "command"];
    const keys = [...preferred.filter((key) => key in record), ...Object.keys(record).filter((key) => !preferred.includes(key))];
    return keys.slice(0, 6).flatMap((key) => {
      const value = record[key];
      if (value === undefined || value === null || value === "") return [];
      const text = typeof value === "string" ? value : JSON.stringify(value);
      return [{ label: key, value: text }];
    });
  } catch {
    return null;
  }
}

function InputDetails({
  input,
  title,
  chrome = "card",
}: {
  input: string;
  title: string;
  chrome?: BlockChrome;
}) {
  const flat = chrome === "flat";
  if (!input) return null;
  if (title.includes(input)) return null;
  const summary = summarizeToolInput(input);
  const body = (
    <pre
      className={
        flat
          ? "tool-card-raw mb-1 max-h-64 overflow-auto whitespace-pre-wrap break-all px-2 py-1 font-mono text-ui-caption leading-relaxed text-muted-foreground"
          : "tool-card-raw mx-3 mb-3 max-h-64 overflow-auto whitespace-pre-wrap break-all rounded-lg border border-border/60 bg-editor px-3 py-2 font-mono text-ui-caption leading-relaxed text-muted-foreground"
      }
    >
      {input}
    </pre>
  );
  // The structured params ARE the audit surface — the 「查看原始参数」fold
  // that duplicated them as raw JSON is gone (issue #166; the delegation card
  // dropped its own fold first). Input with no parseable summary (a shell
  // command, free-form text) keeps that raw text laid open instead of hidden.
  if (summary && summary.length > 0) {
    return (
      <div className="tool-card-params">
        <div className="tool-card-section-label">{t("执行参数")}</div>
        <div className="tool-card-param-list">
          {summary.map(({ label, value }) => (
            <div className="tool-card-param" key={label}>
              <span className="tool-card-param-key">{label}</span>
              <span className="tool-card-param-value" title={value}>{value}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }
  return <div className="tool-card-params"><div className="tool-card-section-label">{t("执行参数")}</div>{body}</div>;
}

function ToolCard({ block, chrome = "card" }: { block: ToolBlock; chrome?: BlockChrome }) {
  const flat = chrome === "flat";
  const send = useChat((s) => s.send);
  const primary = block.locations[0];
  const hasDiff = block.diff !== null;
  const presentation = toolPresentation(block);
  const Icon = presentation.icon;
  const completedWithDiff = block.status === "completed" && hasDiff && block.diff!.oldText !== null;
  const title = presentation.label;
  const detail = presentation.description;
  // Execute-class (shell) cards ride the actual invocation in the subtitle so
  // users can audit WHICH command is running while the spinner turns — the
  // generic "在工作区运行一条命令" gloss alone hides it. Once the command
  // COMPLETES we drop it from the title: the 执行参数 section already spells
  // the command out, so repeating it up top is redundant clutter. Host
  // pre-formats `input` to the command line for execute tools (formatToolInput).
  const commandLine =
    presentation.accent === "execute" && block.status !== "completed" ? (block.input ?? "") : "";

  return (
    <div
      className={
        flat
          ? `tool-card tool-card-flat tool-card-${presentation.accent} status-fade overflow-hidden rounded-sm status-${block.status}`
          : `tool-card tool-card-${presentation.accent} stream-in status-fade card-lift overflow-hidden rounded-lg border border-border bg-card shadow-card status-${block.status}`
      }
    >
      <div className={`flex items-center gap-2 ${flat ? "px-2 py-1" : "px-3 py-2"}`}>
        <span
          className={flat ? `shrink-0 ${block.status === "in_progress" ? "text-primary" : "text-muted-foreground"}` : "tool-icon"}
          title={detail}
        >
          <Icon className={flat ? `${ICON_INLINE} shrink-0` : "size-3 shrink-0"} />
        </span>
        <span className="tool-card-label text-ui-label font-semibold" title={detail}>
          {title}
        </span>
        <span
          className={`tool-card-detail min-w-0 truncate text-ui-caption ${commandLine ? "font-mono" : ""} text-muted-foreground`}
          title={commandLine || detail}
        >
          {commandLine || detail}
        </span>
        {primary && !hasDiff && <FileRef path={primary.path} line={primary.line} toolCallId={block.toolCallId} />}
        <span className="ml-auto flex shrink-0 items-center gap-1.5">
          {/* 在终端中打开/重跑：CLI 自跑的 shell 随工具调用结束（长进程会被
              其超时杀掉），交互/长驻命令属于真实集成终端——输出还能被
              @terminal 持续订阅。预填不自动执行，重跑立即回车。这些是主转录
              专属操作，实时弹框只读，不渲染。 */}
          {!flat && presentation.accent === "execute" && block.input && (
            <>
              <IconButton
                icon={<SquareTerminal className={ICON_INLINE} />}
                label={t("在终端中打开（预填命令，不自动执行）")}
                size="sm"
                onClick={() => send({ type: "runInTerminal", toolCallId: block.toolCallId, execute: false })}
              />
              <IconButton
                icon={<Play className={ICON_INLINE} />}
                label={t("在集成终端重跑该命令")}
                size="sm"
                onClick={() => send({ type: "runInTerminal", toolCallId: block.toolCallId, execute: true })}
              />
            </>
          )}
          {block.reverted &&
            (flat ? (
              <span className="text-ui-micro text-muted-foreground">{t("已回退")}</span>
            ) : (
              <Chip tone="muted">
                <Undo2 className="size-2.5" /> {t("已回退")}
              </Chip>
            ))}
          {block.partiallyReverted &&
            !block.reverted &&
            (flat ? (
              <span className="text-ui-micro text-muted-foreground">{t("部分回退")}</span>
            ) : (
              <Chip tone="muted">
                <Undo2 className="size-2.5" /> {t("部分回退")}
              </Chip>
            ))}
          {block.evicted && (
            <span
              title={t("为了不让长会话占用太多内存，这块输出与差异已从界面释放；回退和导出仍使用完整记录")}
            >
              {flat ? (
                <span className="text-ui-micro text-muted-foreground">{t("内容已释放")}</span>
              ) : (
                <Chip tone="muted">{t("内容已释放")}</Chip>
              )}
            </span>
          )}
          <StatusChip status={block.status} flat={flat} />
        </span>
      </div>
      {hasDiff && (
        <DiffView
          diff={block.diff!}
          chrome={chrome}
          toolCallId={block.toolCallId}
          /* Hunk keep/revert and the revert/open-diff row are main-transcript
             affordances; the live pane only shows the diff itself. */
          hunkActions={
            !flat && completedWithDiff && block.diff!.newText !== null
              ? {
                  decisions: block.hunkDecisions,
                  onApply: (keep) => send({ type: "applyHunkSelection", toolCallId: block.toolCallId, keep }),
                }
              : undefined
          }
          actions={
            flat ? undefined : (
              <>
                {completedWithDiff && (
                  <>
                    <Button
                      variant="canvas"
                      className="rounded-lg"
                      icon={<Undo2 className="size-3" />}
                      title={t("把这个文件恢复成修改前的内容")}
                      onClick={() => send({ type: "revertTool", toolCallId: block.toolCallId })}
                    >
                      {t("回退此改动")}
                    </Button>
                    <Button
                      variant="canvas"
                      className="rounded-lg"
                      icon={<Columns2 className="size-3" />}
                      title={t("在 VSCode 的差异视图里查看这次改动")}
                      onClick={() => send({ type: "openDiff", toolCallId: block.toolCallId })}
                    >
                      {t("文件对比")}
                    </Button>
                  </>
                )}
              </>
            )
          }
        />
      )}
      {!hasDiff && block.input && <InputDetails input={block.input} title={block.title} chrome={chrome} />}
      <OutputDetails
        output={block.output}
        truncatedChars={block.truncatedChars}
        blockId={block.id}
        live={block.status === "in_progress"}
        chrome={chrome}
        evicted={block.evicted === true}
      />
    </div>
  );
}

/**
 * CLI-generated step titles follow fixed English patterns; localize the known
 * prefixes (Launch agent / Reading / Running / Updating todos), keep the rest
 * verbatim.
 */
function localizeStepTitle(title: string): string {
  if (/^task$/i.test(title.trim())) return t("进程内子代理");
  let m = /^Launch agent\(([^)]*)\):\s*([\s\S]*)$/.exec(title);
  if (m) return t("启动进程内子代理 {0}：{1}", m[1]!, m[2]!);
  m = /^Reading\s+([\s\S]+)$/.exec(title);
  if (m) return t("读取 {0}", m[1]!);
  m = /^Running:\s*([\s\S]*)$/.exec(title);
  if (m) return t("运行：{0}", m[1]!);
  if (/^Updating todos$/i.test(title.trim())) return t("更新任务清单");
  return title;
}

/** Deterministic accent color per SubAgent type (hash of the type name). */
function agentAccent(type: string | null): { border: string; icon: string; chip: string } {
  const palette = [
    { border: "border-info/40", icon: "text-info", chip: "bg-info/15 text-info" },
    { border: "border-success/40", icon: "text-success", chip: "bg-success/15 text-success" },
    { border: "border-warning/40", icon: "text-warning", chip: "bg-warning/15 text-warning" },
    { border: "border-primary/40", icon: "text-primary", chip: "bg-primary/15 text-primary" },
  ];
  if (!type) return palette[0]!;
  let hash = 0;
  for (let i = 0; i < type.length; i++) hash = (hash * 31 + type.charCodeAt(i)) >>> 0;
  return palette[hash % palette.length]!;
}

/** Steps beyond this count are folded behind a "show earlier" toggle; the
 * newest steps stay visible because during streaming they arrive at the tail. */
const SUB_AGENT_VISIBLE_STEPS = 4;

const SubAgentCard = memo(function SubAgentCard({ block, chrome = "card" }: { block: SubAgentBlock; chrome?: BlockChrome }) {
  const flat = chrome === "flat";
  const [expanded, setExpanded] = useState(false);
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  /** First-open latch for the lazy-mounted read-only transcript body. */
  const [transcriptMounted, setTranscriptMounted] = useState(false);
  const send = useChat((s) => s.send);
  // Narrow subscription: the stop affordance keys off four session flags and
  // nothing else. Subscribing the whole state re-rendered every SubAgent card
  // (and its nested entry list) on each snapshot — usage ticks, board updates,
  // queue churn — even when nothing this card paints had changed.
  const sessionStreaming = useChat((s) => {
    const st = s.state;
    return !!st && st.status === "streaming" && !!st.sessionId && !st.initializing && !st.replaying;
  });
  // The stop action has to name the session it cancels; a primitive selector
  // keeps that off the whole-state subscription too.
  const sessionId = useChat((s) => s.state?.sessionId ?? null);
  const active = block.status === "pending" || block.status === "in_progress";
  const canStop = active && sessionStreaming;
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const startedAt = block.startedAt;
    if (!active || startedAt === undefined) return;
    // Only the rendered second changes the label; a raw setNow every tick
    // re-rendered the whole card for nothing. Same discipline as
    // CountdownSeconds: skip setState when the derived value is equal.
    let last = Math.floor((Date.now() - startedAt) / 1000);
    const tick = () => {
      const secs = Math.floor((Date.now() - startedAt) / 1000);
      if (secs === last) return;
      last = secs;
      setNow(Date.now());
    };
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [active, block.startedAt]);
  // P2-13: em dash placeholder — the literal word 未知 read as a rendering
  // defect in dense meta rows.
  const duration = block.startedAt === undefined || (!active && block.completedAt === undefined)
    ? "—" : `${Math.max(0, Math.floor(((block.completedAt ?? now) - block.startedAt) / 1000))}s`;
  const children = block.entries.filter((b): b is SubAgentBlock => b.kind === "subagent");
  const nested = block.entries.filter((b): b is ToolBlock => b.kind === "tool");
  // W2: derived counter + localized chip text — memoized so re-renders that
  // don't change `entries` skip the t() replaceAll work.
  const done = useMemo(
    () => nested.filter((b) => b.status === "completed" || b.status === "failed").length,
    [block.entries],
  );
  const overflow = nested.length > SUB_AGENT_VISIBLE_STEPS;
  const hiddenCount = nested.length - SUB_AGENT_VISIBLE_STEPS;
  const visible = overflow && !expanded ? nested.slice(nested.length - SUB_AGENT_VISIBLE_STEPS) : nested;
  const progress = nested.length > 0 ? ` ${done}/${nested.length}` : "";
  const statusChip =
    block.stopped ? (
      <Chip tone="muted">
        <Square className="size-2.5" /> {t("已停止")}
      </Chip>
    ) : block.status === "completed" ? (
      <Chip tone="success">
        <Check className="size-2.5" /> {t("已完成")}
        {progress}
      </Chip>
    ) : block.status === "failed" ? (
      <Chip tone="danger">
        <X className="size-2.5" /> {t("失败")}
      </Chip>
    ) : (
      <Chip tone="info">
        <Loader2 className="size-2.5 animate-spin" /> {t("运行中")}
        {progress}
      </Chip>
    );

  const stepIcon = (s: ToolBlock["status"]) =>
    s === "completed" ? (
      <CheckCircle2 className="size-3.5 shrink-0 text-success" />
    ) : s === "failed" ? (
      <XCircle className="size-3.5 shrink-0 text-destructive" />
    ) : s === "in_progress" ? (
      <Loader2 className="size-3.5 shrink-0 animate-spin text-info" />
    ) : (
      <span className="mt-1 size-3 shrink-0 rounded-full border border-border" />
    );

  const accent = agentAccent(block.agentType);

  return (
    <div
      className={
        flat
          ? "status-fade overflow-hidden rounded-sm"
          : `stream-in status-fade card-lift overflow-hidden rounded-lg border bg-card shadow-card ${accent.border}`
      }
    >
      <div className={`flex items-center gap-2 ${flat ? "px-2 py-1" : "px-3 py-2"}`}>
        <span className={flat ? "shrink-0" : "tool-icon"}>
          <Bot className={`${flat ? ICON_INLINE : "size-3"} shrink-0 ${accent.icon}`} />
        </span>
        <span className="tool-card-title min-w-0 truncate text-ui-label font-semibold">{localizeStepTitle(block.title)}</span>
        {/* min-w-0 + clip: agentType comes from an uncapped regex capture of
            the task title; a pathological one gets clipped instead of evicting
            the status chip. */}
        {block.agentType && (
          <span className="flex max-w-[9rem] shrink-0 items-center overflow-hidden @max-[380px]:hidden">
            <Chip tone="muted" truncate title={block.agentType} className="max-w-full">
              {block.agentType}
            </Chip>
          </span>
        )}
        <span className="ml-auto shrink-0">{statusChip}</span>
        {canStop && (
          <IconButton
            icon={<Square className="size-3" />}
            label={t("停止此进程内子代理")}
            size="sm"
            tone="danger"
            onClick={() => send({ type: "stopSubagent", sessionId: sessionId!, agentId: block.agentId })}
          />
        )}
      </div>
      <div className={`flex flex-wrap gap-3 font-mono text-ui-caption text-muted-foreground ${flat ? "px-2 pb-1" : "px-3 pb-2"}`}>
        <span title={t("token 数是按当前对话估算的，包含会话内子代理的用量")}>
          {block.tokens === undefined ? "—" : `≈ ${block.tokens.toLocaleString()} tokens`}
        </span>
        <span>{t("耗时")} {duration}</span>
      </div>
      {block.entries.length > 0 && (
        <div className={flat ? "px-2 pb-1.5 pt-1" : "border-t border-border/60 px-3 py-2"}>
          <ul className="space-y-2">
            {visible.map((t2) => (
              <li key={t2.toolCallId} className="flex items-center gap-2 text-ui-label">
                {stepIcon(t2.status)}
                <span className={`min-w-0 truncate ${t2.status === "completed" ? "text-muted-foreground" : "text-foreground"}`}>
                  {localizeStepTitle(t2.title || t2.toolName)}
                </span>
              </li>
            ))}
          </ul>
          {children.length > 0 && (
            <div className="mt-2 space-y-2 border-l border-border/70 pl-2">
              {children.map((child) => <SubAgentCard key={child.id ?? child.agentId} block={child} chrome={chrome} />)}
            </div>
          )}
          <button
            onClick={() => {
              setTranscriptMounted(true);
              setTranscriptOpen((v) => !v);
            }}
            className="mt-2 flex items-center gap-1 text-ui-caption text-muted-foreground hover:text-foreground"
          >
            {transcriptOpen ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" />}
            {transcriptOpen ? t("收起") : t("查看完整记录")}
          </button>
          <Collapse open={transcriptOpen}>
            {/* Lazy mount (same discipline as OutputDetails): a folded
                read-only transcript used to pin every nested entry's output
                in the DOM — hundreds of entries per SubAgent card. */}
            {transcriptMounted && (
              <div className="mt-1 space-y-1 border-l border-border/50 pl-2 text-ui-caption text-muted-foreground">
                {block.entries.map((entry, index) => <ReadOnlySubAgentEntry key={entry.id ?? `${entry.kind}-${index}`} block={entry} chrome={chrome} />)}
              </div>
            )}
          </Collapse>
          {overflow && (
            <button
              onClick={() => setExpanded((v) => !v)}
              className="mt-2 flex items-center gap-1 text-ui-caption text-muted-foreground hover:text-foreground"
            >
              {expanded ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" />}
              {expanded ? t("收起") : t("显示更早 {0} 条", String(hiddenCount))}
            </button>
          )}
        </div>
      )}
    </div>
  );
});

function ReadOnlySubAgentEntry({ block, chrome = "card" }: { block: Block; chrome?: BlockChrome }) {
  if (block.kind === "subagent") return null; // Rendered once in the tree above.
  if (block.kind === "tool") {
    return (
      <div>
        <div>
          {localizeStepTitle(block.title || block.toolName)} ·{" "}
          <StatusChip status={block.status} flat={chrome === "flat"} />
        </div>
        {block.input && (
          <pre className="max-h-32 overflow-auto whitespace-pre-wrap break-all opacity-80">{block.input}</pre>
        )}
        {/* The output rides the SAME OutputDetails as the main transcript's
            tool card: a bare <pre> had no truncation notice and no way to get
            the text back once the host capped it. The recover row (「已截断 N
            字符」+「复制全部」) is the recovery exit.
            NOTE: no `blockId` here — nested subagent entries live inside
            `subagent.entries`, NOT in the host's top-level block list, so the
            host's exportToolOutput lookup could not resolve them (a dead
            「查看完整输出」button is worse than none). The host needs a deep
            lookup before that affordance can be offered here. */}
        <OutputDetails
          output={block.output}
          truncatedChars={block.truncatedChars}
          chrome={chrome}
          evicted={block.evicted === true}
        />
        {block.evicted && (
          <div className="text-ui-caption opacity-60">{t("内容已释放")}</div>
        )}
      </div>
    );
  }
  if (block.kind === "thought") return <div><Brain className="mr-1 inline size-3" />{block.evicted ? <span className="opacity-60">{t("内容已释放")}</span> : block.text}</div>;
  if (block.kind === "text" || block.kind === "user") return <Markdown text={block.text} />;
  if (block.kind === "plan") return <TaskList block={block} chrome={chrome} />;
  return <div>{block.notice}</div>;
}

function ThoughtCard({
  block,
  isLatest,
  turnActive,
  chrome = "card",
}: {
  block: ThoughtBlock;
  /** True while this thought is the transcript tail (still streaming). */
  isLatest: boolean;
  /** True while the turn is generating (status=streaming, no replay/init). */
  turnActive: boolean;
  chrome?: BlockChrome;
}) {
  const flat = chrome === "flat";
  // Default OPEN: the live reasoning is the interesting part of a turn.
  const [open, setOpen] = useState(true);
  // Pitfall #27: mount the heavy reasoning body only after it was first shown.
  // This card starts open, so its first "open" is at mount — keep that true so
  // the visible content and auto-collapse rhythm stay byte-identical.
  const [openedOnce, setOpenedOnce] = useState(true);
  // User override wins: once they toggle manually, stop auto-collapsing.
  const userTouched = useRef(false);
  // Auto-collapse shortly after the thought is done — i.e. when it stops
  // being the transcript tail (the next block started) or the turn ended.
  // The delay lets the user finish skimming before the card folds itself.
  const done = !isLatest || !turnActive;
  useEffect(() => {
    if (!done || userTouched.current) return;
    const timer = setTimeout(() => setOpen(false), 1600);
    return () => clearTimeout(timer);
  }, [done]);
  return (
    <div
      className={
        flat
          ? "overflow-hidden rounded-sm"
          : "stream-in card-lift overflow-hidden rounded-lg border border-border/70 bg-panel/60 shadow-card"
      }
    >
      <button
        onClick={() => {
          userTouched.current = true;
          setOpenedOnce(true);
          setOpen((v) => !v);
        }}
        className={`flex w-full items-center gap-2 text-left text-ui-label text-muted-foreground hover:text-foreground ${flat ? "px-2 py-1" : "px-3 py-2"}`}
      >
        <Caret open={open} className="size-3.5" />
        {!flat && <Brain className="size-3.5 text-primary" />}
        {t("思考过程")}
        {block.evicted && (
          <span className="text-ui-micro text-muted-foreground/70">{t("内容已释放")}</span>
        )}
      </button>
      <Collapse open={open}>
        {openedOnce &&
          (flat ? (
            <div className="thought-body px-2 py-1 text-ui-label leading-relaxed text-muted-foreground">
              <Markdown text={block.text} />
            </div>
          ) : (
            <div className="thought-body border-t border-border/60 px-3 py-2 text-ui-label leading-relaxed text-muted-foreground">
              <Markdown text={block.text} />
            </div>
          ))}
      </Collapse>
    </div>
  );
}



function TaskList({ block, chrome = "card" }: { block: Extract<Block, { kind: "plan" }>; chrome?: BlockChrome }) {
  const flat = chrome === "flat";
  const send = useChat((s) => s.send);
  const total = block.entries.length;
  const done = block.entries.filter((e) => e.status === "completed").length;
  // A TaskList card is checkable by the user even when the agent never drives
  // the todo tool. in_progress items are the agent's claim — ticking those
  // would fight the agent's own bookkeeping, so they stay inert. Stale clicks
  // (block gone) are dropped host-side silently.
  const tickable = Boolean(block.id);
  return (
    <div
      className={
        flat
          ? "rounded-sm px-2 py-1"
          : "stream-in card-lift rounded-lg border border-border bg-card px-3 py-3 shadow-card"
      }
    >
      <div className={`flex items-center gap-2 text-ui-label font-semibold ${flat ? "mb-1" : "mb-2"}`}>
        <CircleDot className="size-3.5 text-primary" />
        {t("任务清单")}
        <span aria-live="polite" className="ml-auto font-mono text-ui-caption text-muted-foreground">
          {done} / {total}
        </span>
      </div>
      <ul className="space-y-2">
        {block.entries.map((entry, i) => {
          const clickable = tickable && block.id && entry.status !== "in_progress";
          const label = (
            <>
              {entry.status === "completed" ? (
                <CheckCircle2 className="size-3.5 shrink-0 translate-y-[1px] text-success" />
              ) : entry.status === "in_progress" ? (
                <Loader2 className="size-3.5 shrink-0 translate-y-[1px] animate-spin text-primary" />
              ) : (
                <span className="mt-1 size-3 shrink-0 rounded-full border border-border" />
              )}
              <span className={`min-w-0 break-words ${entry.status === "completed" ? "text-muted-foreground line-through" : "text-foreground"}`}>
                {entry.content}
              </span>
            </>
          );
          return (
            <li key={i} className={`flex items-start gap-2 text-ui-label status-${entry.status ?? "pending"}`}>
              {clickable ? (
                <button
                  type="button"
                  className="flex min-w-0 items-start gap-2 text-left"
                  title={entry.status === "completed" ? t("取消勾选") : t("标记完成")}
                  onClick={() => send({ type: "togglePlanItem", blockId: block.id!, index: i })}
                >
                  {label}
                </button>
              ) : (
                label
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * `/init` 命令气泡只是触发器，进度与结果统一由 InitIndexCard 承载。普通转录里
 * 保留它只会留下一个孤立的「/init」气泡，因此隐藏。focusMode 只保留用户块与
 * 助手正文，而空状态按 `state.blocks`（非过滤后的列表）判定 —— 在仅含 /init
 * 的会话里隐藏它会得到整屏空白，故 focusMode 仍然显示。
 */
function isInitPromptBlock(block: Block): boolean {
  return block.kind === "user" && /^\/init(?:\s|$)/i.test(block.text.trim());
}

function UserMessage({
  block,
  canDelete,
  checkpoint,
  onEditingChange,
}: {
  block: Extract<Block, { kind: "user" }>;
  canDelete: boolean;
  /** This turn's workspace checkpoint (M3 P0-1); absent → no rollback entry. */
  checkpoint?: CheckpointUi;
  /** Reports inline-editor open/close so the parent can hide the floating
   * "jump to latest" pill (z-20, bottom-right) while editing — a near-bottom
   * bubble's editor action row would otherwise sit under the pill. Stable
   * parent callback (BlockView is memo'd); identifies THIS bubble. */
  onEditingChange?: (blockId: string, editing: boolean) => void;
}) {
  const send = useChat((s) => s.send);
  const { copied, copy } = useCopied();
  // UI-audit 4.3 P1: ONE hover/focus action bar per message (copy / edit /
  // delete / rollback) inside the bubble, hidden until hover/focus — the old
  // floating icon row (40% visible forever) competed with the reading flow.
  const barBtnClass = (danger = false) =>
    `press shrink-0 rounded-md p-1 text-muted-foreground transition-colors hover:bg-surface hover:text-foreground${
      danger ? " hover:bg-destructive/10 hover:text-destructive" : ""
    }`;
  // P1-8: rollback moved from an inline armed pill-row to the shared
  // ConfirmDialog (three-action variant) — delete already uses the dialog,
  // and one dangerous-action language across the product beats three.
  const [confirmRollback, setConfirmRollback] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  // Multimodal plan A: in-panel lightbox instead of leaving the panel for
  // VSCode's image preview. `failedImages` keeps a broken thumbnail from
  // rendering as an empty bordered box.
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [failedImages, setFailedImages] = useState<Record<number, boolean>>({});
  // M4 P1-9: draft for the inline editor; null = not editing.
  const [draft, setDraft] = useState<string | null>(null);
  useEffect(() => {
    if (!canDelete) {
      setConfirmRollback(false);
      setDraft(null);
    }
  }, [canDelete]);
  const editing = draft !== null;
  const editingBlockId = block.id;
  useEffect(() => {
    if (!editingBlockId) return;
    onEditingChange?.(editingBlockId, editing);
    return () => onEditingChange?.(editingBlockId, false);
  }, [editingBlockId, editing, onEditingChange]);
  const showRollback = canDelete && !!block.id && !!checkpoint;
  const rollback = () => {
    setConfirmRollback(false);
    send({ type: "restoreCheckpoint", userBlockId: block.id! });
  };
  const startEdit = () => {
    setDraft(block.text);
  };
  const cancelEdit = () => {
    setDraft(null);
  };
  const submitEdit = () => {
    const text = (draft ?? "").trim();
    if (!text || !block.id) return;
    setDraft(null);
    send({ type: "editAndResend", blockId: block.id, text });
  };
  return (
    <div className="stream-in relative flex justify-end hover:z-10">
      {/* user-bubble scopes the attached-code-context styling (styles.css):
          fenced blocks here read as right-clicked source context, not as
          model output. */}
      <div className="user-bubble user-bubble-gradient group relative max-w-[85%] rounded-2xl rounded-br-lg px-3 py-2 text-ui-body leading-relaxed text-foreground shadow-card">
        {draft !== null ? (
          /* M4 P1-9 inline editor: re-sending truncates this turn and
             everything after it (checkpoint restore first when available),
             so the editor replaces the bubble rather than cloning it. */
          <div className="w-full min-w-0" onClick={(e) => e.stopPropagation()}>
            <TextArea
              className="max-h-64 min-h-16 w-full min-w-0 leading-relaxed"
              resizable={false}
              value={draft}
              rows={Math.min(12, Math.max(3, draft.split("\n").length + 1))}
              aria-label={t("编辑消息")}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  submitEdit();
                } else if (e.key === "Escape") {
                  e.preventDefault();
                  cancelEdit();
                }
              }}
            />
            <div className="mt-2 flex flex-wrap items-center justify-end gap-1.5">
              <span className="min-w-0 flex-1 text-ui-caption text-muted-foreground">
                {t("重发会删除这条消息和之后的所有对话")}
              </span>
              <Button variant="ghost" size="sm" onClick={cancelEdit}>
                {t("取消")}
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={!draft.trim()}
                title={t("重发")}
                onClick={submitEdit}
              >
                {t("重发")}
              </Button>
            </div>
          </div>
        ) : (
          <>
        {block.origin === "qq" && (
          <div className="mb-1.5 flex items-center gap-1.5" title={t("这条消息来自 QQ 机器人转发的远程用户，不是本机输入")}>
            <Chip tone="info">QQ</Chip>
            <span className="text-ui-micro text-muted-foreground">{t("来自 QQ 渠道")}</span>
          </div>
        )}
        <Markdown text={block.text} />
        {block.images && block.images.length > 0 && (() => {
          // Only data: payloads render — a transcript string must never turn
          // into a live remote <img src> fetch. Captions stay keyed by the
          // ORIGINAL index: `imageCaptions` is aligned with `block.images`,
          // and filtering out non-data entries must not shift them.
          const images = block.images
            .map((src, index) => ({ src, index }))
            .filter((entry) => entry.src.startsWith("data:image/"));
          if (images.length === 0) return null;
          const single = images.length === 1;
          return (
            <div className={`mt-2 grid w-fit gap-2 ${single ? "grid-cols-1" : "grid-cols-2"}`}>
              {images.map(({ src, index }, i) => {
                const caption = (block.imageCaptions?.[index] ?? "").trim();
                return (
                  <div key={i} className={`flex min-w-0 flex-col gap-1 ${single ? "" : "w-16"}`}>
                    <button
                      type="button"
                      className={`group relative block cursor-zoom-in overflow-hidden rounded-md border border-border bg-editor transition duration-200 hover:ring-1 hover:ring-primary/60 focus-visible:ring-1 focus-visible:ring-primary/60 ${
                        single ? "h-32 w-fit max-w-[260px]" : "size-16"
                      }`}
                      aria-label={t("查看第 {0} 张图片", i + 1)}
                      title={t("查看第 {0} 张图片", i + 1)}
                      onClick={() => setLightbox(i)}
                    >
                      {failedImages[i] ? (
                        <span
                          className={
                            single
                              ? "flex h-32 w-40 items-center justify-center px-3 text-ui-micro text-muted-foreground"
                              : "flex size-full items-center justify-center px-1 text-center text-ui-micro text-muted-foreground"
                          }
                        >
                          {t("加载失败")}
                        </span>
                      ) : (
                        <img
                          className={
                            single
                              ? "h-32 w-auto max-w-[260px] object-cover transition-transform duration-200 group-hover:scale-105"
                              : "size-full object-cover transition-transform duration-200 group-hover:scale-105"
                          }
                          src={src}
                          alt={t("附件图片 {0}", i + 1)}
                          onError={() => setFailedImages((prev) => ({ ...prev, [i]: true }))}
                        />
                      )}
                    </button>
                    {caption && (
                      <span
                        className={`truncate text-ui-micro text-muted-foreground ${
                          single ? "max-w-[260px]" : "w-full"
                        }`}
                        title={caption}
                      >
                        {caption}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })()}
        {block.evicted && (!block.images || block.images.length === 0) && (
          <div className="mt-2">
            <Chip
              tone="muted"
              title={t("为了不让长会话占用太多内存，附件图片已从界面释放；完整记录仍然保留")}
              ariaLabel={t("附件图片已释放")}
            >
              {t("附件图片已释放")}
            </Chip>
          </div>
        )}
        <ImageLightbox
          open={lightbox !== null}
          images={block.images ?? []}
          index={lightbox ?? 0}
          onIndexChange={setLightbox}
          onClose={() => setLightbox(null)}
          ariaLabel={t("图片预览")}
          onOpenExternal={(src) => send({ type: "openImage", dataUrl: src })}
        />
        {/* subtle inner highlight so the bubble reads as a solid plane */}
        <div className="pointer-events-none absolute inset-0 rounded-2xl rounded-br-lg shadow-inner" />
        {/* UI-audit 4.3 P1 / hover bar: absolutely positioned so a hidden bar
            never reserves layout space (a 26px dead strip at every bubble
            bottom). translate-y-3 lands it exactly over the bubble's 8px
            bottom padding + the 12px transcript gap — no overlap with the next
            block, and revealing it cannot grow the content (the scroll anchor
            ResizeObserver would otherwise jump to bottom). */}
        {(canDelete || showRollback) && (
          <div className="pointer-events-none absolute bottom-0 right-1 z-10 flex translate-y-3 items-center gap-0.5 rounded-md border border-border bg-card px-1 opacity-0 shadow-card transition-opacity duration-150 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100">
            <button
              className={barBtnClass()}
              title={copied ? t("已复制") : t("复制")}
              aria-label={copied ? t("已复制") : t("复制")}
              onClick={() => copy(block.text)}
            >
              {copied ? <Check className="size-3 text-primary" /> : <Copy className="size-3" />}
            </button>
            {canDelete && block.id && (
              <button
                className={barBtnClass()}
                title={t("编辑并重发该消息")}
                aria-label={t("编辑并重发该消息")}
                onClick={() => (editing ? cancelEdit() : startEdit())}
              >
                <Pencil className="size-3" />
              </button>
            )}
            {canDelete && block.id && (
              <button
                data-variant="danger"
                className={barBtnClass(true)}
                title={t("删除该消息及其后所有内容")}
                aria-label={t("删除该消息及其后所有内容")}
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 className="size-3" />
              </button>
            )}
            {showRollback && (
              <button
                className={barBtnClass()}
                title={t("回滚到这一轮之前")}
                aria-label={t("回滚到这一轮之前")}
                onClick={() => setConfirmRollback(true)}
              >
                <History className="size-3" />
              </button>
            )}
            {canDelete && block.id && (
              <button
                className={barBtnClass()}
                title={t("从此轮分叉")}
                aria-label={t("从此轮分叉")}
                onClick={() => send({ type: "forkSession", userBlockId: block.id! })}
              >
                <GitFork className="size-3" />
              </button>
            )}
          </div>
        )}
          </>
        )}
      </div>

      {confirmRollback && (
        <ConfirmDialog
          title={t("回滚到这一轮之前")}
          message={t("只删除这条消息及之后的所有对话")}
          onCancel={() => setConfirmRollback(false)}
          actions={[
            {
              label: t("回退对话"),
              title: t("只删除这条消息及之后的所有对话"),
              variant: "primary",
              onClick: () => rollback(),
            },
          ]}
        />
      )}

      {confirmDelete && (
        <ConfirmDialog
          title={t("删除消息")}
          message={t("确定删除该消息及其后所有内容吗？此操作不可撤销。")}
          onConfirm={() => {
            setConfirmDelete(false);
            send({ type: "deleteUserMessage", blockId: block.id! });
          }}
          onCancel={() => setConfirmDelete(false)}
        />
      )}
    </div>
  );
}

/** Collapsible context-compression card (slash /compress). The carried
 * conversation summary is long, so it stays folded until requested. */
function CompressionCard({ block, chrome = "card" }: { block: Extract<Block, { kind: "compression" }>; chrome?: BlockChrome }) {
  const flat = chrome === "flat";
  const [open, setOpen] = useState(false);
  // Pitfall #27: the carried summary is long — mount its pane only on first open.
  const [openedOnce, setOpenedOnce] = useState(false);
  const hasSummary = block.summary !== null;
  return (
    <div
      className={
        flat
          ? "overflow-hidden rounded-sm"
          : "stream-in card-lift overflow-hidden rounded-lg border border-border/60 bg-card shadow-card"
      }
    >
      <button
        onClick={() => {
          if (!hasSummary) return;
          setOpenedOnce(true);
          setOpen((v) => !v);
        }}
        disabled={!hasSummary}
        className={`flex w-full items-center gap-2 text-left text-ui-label ${flat ? "px-2 py-1" : "px-3 py-2"} ${
          hasSummary ? "text-muted-foreground hover:text-foreground" : "text-muted-foreground"
        }`}
      >
        {hasSummary ? <Caret open={open} /> : <CircleDot className="size-3 shrink-0" />}
        <span className="min-w-0 truncate">{block.notice}</span>
        {hasSummary && <Chip tone="muted">{t("上下文摘要")}</Chip>}
      </button>
      <Collapse open={open && hasSummary}>
        {openedOnce && (
          <div className={flat ? "px-2 py-1" : "border-t border-border/60 px-3 py-2"}>
            <div className="max-h-64 overflow-y-auto text-ui-label leading-relaxed text-muted-foreground">
              {block.summary !== null && <Markdown text={block.summary} />}
            </div>
          </div>
        )}
      </Collapse>
    </div>
  );
}

/**
 * Header chip row pinned to ONE line: chips that exceed the available width
 * collapse into a `+N` chip — the full breakdown lives in the expanded body,
 * so a many-source injection never balloons the header into a chip cloud.
 * Widths come from an invisible full-width clone (hidden chips would measure
 * 0 otherwise); jsdom lays nothing out (offsetWidth/clientWidth 0), so it
 * keeps every chip visible.
 */
function InjectedChipRow({ chips }: { chips: ReactNode[] }) {
  const rowRef = useRef<HTMLDivElement | null>(null);
  const measureRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(chips.length);
  useEffect(() => {
    const row = rowRef.current;
    const measure = measureRef.current;
    if (!row || !measure) return;
    const compute = () => {
      const avail = row.clientWidth;
      const widths = Array.from(measure.children as HTMLCollectionOf<HTMLElement>).map((c) => c.offsetWidth);
      if (avail <= 0 || widths.length !== chips.length) return;
      const GAP = 8;
      const fit = (limit: number) => {
        let used = 0;
        let k = 0;
        for (let i = 0; i < chips.length; i++) {
          const next = k === 0 ? (widths[i] ?? 0) : used + GAP + (widths[i] ?? 0);
          if (next > limit) break;
          used = next;
          k = i + 1;
        }
        return k;
      };
      if (fit(avail) === chips.length) {
        setVisible(chips.length);
        return;
      }
      // Reserve the "+N" chip (+ gap) so the row still ends on one line.
      setVisible(Math.max(fit(avail - 44), 1));
    };
    const ro = new ResizeObserver(compute);
    ro.observe(row);
    compute();
    return () => ro.disconnect();
  }, [chips.length]);
  const hidden = Math.max(chips.length - visible, 0);
  return (
    <div className="relative min-w-0 flex-1">
      <div ref={rowRef} className="flex items-center gap-x-2 overflow-hidden">
        {chips.slice(0, visible)}
        {hidden > 0 && (
          <Chip tone="muted" title={t("其余注入类别见展开详情")}>
            +{hidden}
          </Chip>
        )}
      </div>
      <div
        ref={measureRef}
        aria-hidden
        className="pointer-events-none absolute left-0 top-0 flex gap-x-2 opacity-0"
      >
        {chips}
      </div>
    </div>
  );
}

/**
 * One injected body (pitfall #27 mount discipline): short bodies stay inline;
 * taller ones fold behind a caret and mount their text only on first open, so
 * expanding a many-source card stays a compact list instead of a wall of
 * eagerly mounted panes. Same "fold only pays off once content is tall" rule
 * as the tool-output rows.
 */
function InjectedBody({ content }: { content: string }) {
  const [open, setOpen] = useState(false);
  const [openedOnce, setOpenedOnce] = useState(false);
  const pane = (
    <pre className="mt-1 max-h-64 overflow-y-auto whitespace-pre-wrap break-words rounded-lg bg-editor/60 px-2.5 py-2 font-mono text-ui-caption leading-relaxed text-muted-foreground">
      {content}
    </pre>
  );
  if (content.trimEnd().split("\n").length < 3) return pane;
  return (
    <>
      <button
        onClick={() => {
          setOpenedOnce(true);
          setOpen((v) => !v);
        }}
        className="mt-1 flex w-full items-center gap-1.5 text-left text-ui-caption text-muted-foreground hover:text-foreground"
      >
        <Caret open={open} />
        {t("查看内容")}
      </button>
      <Collapse open={open}>{openedOnce && pane}</Collapse>
    </>
  );
}

/**
 * Auto-injected-context card (first prompt of a session): what the model
 * actually sees beyond the typed text — the assembled system instruction, the
 * joined hierarchical memory, each context file, with FULL bodies (the
 * CLI-side acp-context-report Mod surfaces them). MCP entries show only the
 * server name: their declaration bodies still feed the token estimate, but the
 * tool-by-tool detail is not surfaced here. Folded by default; the header
 * lists what was injected on ONE line (chips that don't fit collapse into
 * `+N`), and each body in the expanded list folds until opened.
 */
function InjectedContextCard({ block, chrome = "card" }: { block: Extract<Block, { kind: "injected" }>; chrome?: BlockChrome }) {
  const flat = chrome === "flat";
  const [open, setOpen] = useState(false);
  // Pitfall #27: a many-source injected body is heavy — mount it on first open.
  const [openedOnce, setOpenedOnce] = useState(false);
  const counts = injectedCategoryCounts(block.items);
  const systemCount = counts.system;
  const memoryCount = counts.memory;
  const fileCount = counts.files;
  const knowledgeCount = counts.knowledge;
  // NOTE (2026-11-18): main-session injected cards no longer carry MCP items
  // (MCP is disabled at spawn, served by Super Agent child sessions via the
  // host broker), so these two chips are inert for the main panel today. Kept
  // for old persisted cards and potential child-session transcript reuse — do
  // not strip the rendering without handling those sources first.
  const mcpCarried = counts.mcpCarried;
  const mcpProject = counts.mcpProject;
  const evicted = block.evicted === true;
  const chips: ReactNode[] = [];
  if (systemCount > 0) chips.push(<Chip key="system" tone="info">{t("系统提示词")}</Chip>);
  if (memoryCount > 0) chips.push(<Chip key="memory" tone="muted">{t("全局记忆")}</Chip>);
  if (fileCount > 0) chips.push(<Chip key="files" tone="muted">{t("项目记忆")} {fileCount}</Chip>);
  if (knowledgeCount > 0) chips.push(<Chip key="knowledge" tone="muted">{t("项目知识库")} {knowledgeCount}</Chip>);
  if (mcpCarried > 0) chips.push(<Chip key="mcp" tone="muted">{t("MCP 服务器")} {mcpCarried}</Chip>);
  // No "MCP 未连接 N" chip on purpose: the main panel session runs without any
  // MCP server, so an unconnected server was never injected into the request —
  // claiming a warning status here is misleading (2026-11-18 user report). The
  // MCP settings card owns live connection status for servers the user has set.
  if (mcpProject > 0) chips.push(<Chip key="mcpProject" tone="info">{t("MCP 项目级")} {mcpProject}</Chip>);
  return (
    <div
      className={
        flat
          ? "overflow-hidden rounded-sm"
          : "stream-in card-lift overflow-hidden rounded-lg border border-border/60 bg-card shadow-card"
      }
    >
      <button
        onClick={() => {
          setOpenedOnce(true);
          setOpen((v) => !v);
        }}
        className={`flex w-full items-center gap-x-2 text-left text-ui-label text-muted-foreground hover:text-foreground ${flat ? "px-2 py-1" : "px-3 py-2"}`}
      >
        <Caret open={open} />
        <span className="shrink-0 font-medium text-foreground/75">{t("自动注入")}</span>
        {block.tokens !== undefined && (
          <span className="shrink-0 font-mono text-ui-micro text-muted-foreground">
            ≈ {block.tokens.toLocaleString()} tokens
          </span>
        )}
        <InjectedChipRow chips={chips} />
      </button>
      <Collapse open={open}>
        {openedOnce && (
          <div className={flat ? "px-2 py-1" : "border-t border-border/60 px-3 py-2"}>
            {evicted && (
              <div className="mb-2 text-ui-caption opacity-60">
                <Info className="mr-1 inline size-3" />
                {t("内容已释放")}
              </div>
            )}
            <div className="flex flex-col gap-3">
              {block.items.map((item, idx) =>
                item.kind === "system" && item.content ? (
                  <SystemPromptSections key={idx} content={item.content} />
                ) : item.kind === "mcp" ? (
                  <div
                    key={idx}
                    className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-ui-caption font-medium text-foreground/80"
                  >
                    <Plug className="size-3 shrink-0 text-muted-foreground" />
                    <span className="shrink-0">{item.label}</span>
                    {item.scope === "both" && <Chip tone="warning">{t("项目级覆盖全局")}</Chip>}
                    {item.scope === "project" && <Chip tone="info">{t("项目级")}</Chip>}
                    {item.scope === "global" && <Chip tone="muted">{t("全局")}</Chip>}
                    {item.connected === false && <Chip tone="warning">{t("这次请求没有带上")}</Chip>}
                  </div>
                ) : (
                  <div key={idx} className="min-w-0">
                    <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-ui-caption font-medium text-foreground/80">
                      <span className="shrink-0">{item.label}</span>
                      {item.path && (
                        <span className="min-w-0 truncate font-mono text-ui-micro text-muted-foreground">{item.path}</span>
                      )}
                      <span className="shrink-0 text-muted-foreground">{t("{0} 字符", item.content.length)}</span>
                    </div>
                    {item.content && <InjectedBody content={item.content} />}
                  </div>
                )
              )}
            </div>
          </div>
        )}
      </Collapse>
    </div>
  );
}

/**
 * Welcome-screen (empty state) summary of what the model will auto-inject on
 * the first prompt. The host pre-collects this from disk BEFORE the session
 * starts, so it shows real category counts + tokens rather than placeholder
 * copy. Body-free by design (see PreInjectedContextItem): the detail lists
 * each source's category / label / path / size, never the full body. Expanded
 * by default so the user sees at a glance what costs context — unlike the
 * message-flow InjectedContextCard, this row never reuses InjectedChipRow's
 * hidden measuring clone / overflow-hidden `+N` logic (that machinery left a
 * narrow rounded sliver in the empty-state pill).
 */
function PreInjectedContextSummary({ value }: { value: PreInjectedContext }) {
  const [open, setOpen] = useState(true);
  const counts = injectedCategoryCounts(value.items);
  const chips: ReactNode[] = [];
  if (counts.system > 0) chips.push(<Chip key="system" tone="info">{t("系统提示词")}</Chip>);
  if (counts.memory > 0) chips.push(<Chip key="memory" tone="muted">{t("全局记忆")}</Chip>);
  if (counts.files > 0) chips.push(<Chip key="files" tone="muted">{t("项目记忆")} {counts.files}</Chip>);
  if (counts.knowledge > 0) chips.push(<Chip key="knowledge" tone="muted">{t("项目知识库")} {counts.knowledge}</Chip>);
  if (counts.mcpCarried > 0) chips.push(<Chip key="mcp" tone="muted">{t("MCP 服务器")} {counts.mcpCarried}</Chip>);
  // A per-row category glyph (with a hover title from the existing l10n keys)
  // says which bucket a source landed in — the label/path alone cannot.
  const category = (kind: string) => {
    switch (kind) {
      case "system": return { Icon: SquareTerminal, title: t("系统提示词") };
      case "memory": return { Icon: Brain, title: t("全局记忆") };
      case "context-file": return { Icon: FileText, title: t("项目记忆") };
      case "knowledge": return { Icon: Bookmark, title: t("项目知识库") };
      case "mcp": return { Icon: Plug, title: t("MCP 服务器") };
      default: return { Icon: FileText, title: t("自动注入") };
    }
  };
  return (
    <div className="mt-4 w-fit max-w-full rounded-lg border border-border/60 bg-card/60 px-2.5 py-2">
      <button
        type="button"
        aria-expanded={open}
        title={t("会话开始前自动注入的内容概览")}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full flex-wrap items-center justify-center gap-x-2 gap-y-1 text-left text-ui-label text-muted-foreground hover:text-foreground"
      >
        <Caret open={open} />
        <Sparkles className="size-3 shrink-0 text-primary/70" />
        <span className="shrink-0 font-medium text-foreground/75">{t("自动注入")}</span>
        <span className="flex min-w-0 flex-wrap items-center gap-1.5">{chips}</span>
        <span className="shrink-0 font-mono text-ui-micro tabular-nums text-muted-foreground">
          ≈ {value.tokens.toLocaleString()} tokens
        </span>
      </button>
      <Collapse open={open}>
        {open && (
          <div className="mt-2 flex max-h-64 flex-col gap-1 overflow-y-auto border-t border-border/60 pt-2">
            {value.items.map((item, idx) => {
              const { Icon, title } = category(item.kind);
              return (
                <div
                  key={idx}
                  className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-left text-ui-caption font-medium text-foreground/80"
                >
                  <span className="inline-flex shrink-0" title={title}>
                    <Icon className="size-3 text-muted-foreground" />
                  </span>
                  <span className="shrink-0">{item.label}</span>
                  {item.path && (
                    <span className="min-w-0 truncate font-mono text-ui-micro text-muted-foreground">{item.path}</span>
                  )}
                  <span className="shrink-0 text-muted-foreground">{t("{0} 字符", item.chars)}</span>
                </div>
              );
            })}
          </div>
        )}
      </Collapse>
    </div>
  );
}

/**
 * The system-prompt body, visually split at the CLI's hierarchical-memory
 * markers: core instruction, global memory, then one segment per inlined
 * context file. Splitting is pure display (the stored body stays verbatim).
 * The core instruction's body is NOT rendered here — only its UTF-8 byte
 * size; the developer-only export channel (panel's core-prompt.md write)
 * surfaces the full text on disk for prompt iteration. */
function SystemPromptSections({ content }: { content: string }) {
  const sections = useMemo(() => (content ? splitSystemPromptSections(content) : []), [content]);
  if (sections.length === 0) return null;
  return (
    <div className="flex flex-col gap-3">
      {sections.map((s, i) => (
        <div key={i} className="min-w-0">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-ui-caption font-medium text-foreground/80">
            {s.kind === "context-file" ? (
              <>
                <FileText className="size-3 shrink-0 text-muted-foreground" />
                <span className="min-w-0 truncate font-mono text-ui-micro">{s.path}</span>
              </>
            ) : (
              <span className="shrink-0">{s.kind === "core" ? t("核心提示词") : t("记忆")}</span>
            )}
            <span className="shrink-0 text-muted-foreground">
              {s.kind === "core"
                ? t("{0} 字节", new TextEncoder().encode(s.content).length)
                : t("{0} 字符", s.content.length)}
            </span>
          </div>
          {s.kind !== "core" && <InjectedBody content={s.content} />}
        </div>
      ))}
    </div>
  );
}

/**
 * Memoized per-block renderer (P4): the default shallow compare anchors on
 * the block reference. With P-1 block patches the unchanged prefix keeps its
 * references (`applyBlockPatch` reuses `blocks.slice(0, tailStart)`), so
 * streaming re-renders only the re-sent tail instead of the whole list.
 * `isLatest`/`turnActive` feed ThoughtCard's auto-collapse; identity-only
 * changes re-render thought cards cheaply (no markdown work when text is
 * unchanged — Markdown memoizes on its `text` prop).
 */
export const BlockView = memo(function BlockView({
  block,
  isLatest,
  turnActive,
  canCopy,
  canRegenerate,
  canDelete,
  checkpoint,
  showAvatar,
  onRegenerate,
  onRemember,
  onEditingChange,
  chrome = "card",
}: {
  block: Block;
  isLatest: boolean;
  turnActive: boolean;
  /** Surface style for card-shaped blocks. `card` (default) is the main
   * transcript; `flat` is the Super Agent live pane (no frames/shadows). */
  chrome?: BlockChrome;
  /** False while replaying (history restore) — the replay placeholder is a
   * text block and must not grow copy/regenerate actions. */
  canCopy: boolean;
  canRegenerate: boolean;
  /** Deleting is only offered on a settled transcript (not replaying /
   * initializing / streaming) — mirrors the host-side gate. */
  canDelete: boolean;
  /** This turn's checkpoint (user blocks only, M3 P0-1). */
  checkpoint?: CheckpointUi;
  /** UI-audit 4.3 P1: brand avatar only on speaker switch / turn start. */
  showAvatar: boolean;
  onRegenerate: () => void;
  /** M4 P1-9: forwarded to UserMessage's inline editor (see there). */
  onEditingChange?: (blockId: string, editing: boolean) => void;
  /** F3 Phase 2: open the quick-add memory dialog with this assistant text. */
  onRemember?: (text: string) => void;
}) {
  // Copy feedback for the assistant-message action bar (one hook per block is
  // fine — the state is a single boolean + timer, and BlockView is memo'd).
  const { copied, copy } = useCopied();
  switch (block.kind) {
    case "user":
      return (
        <UserMessage
          block={block}
          canDelete={canDelete}
          checkpoint={checkpoint}
          onEditingChange={onEditingChange}
        />
      );
    case "text":
      // Whitespace-only text blocks (streaming separators like "\n\n" between
      // tool calls) render as an orphaned avatar on an empty row — Markdown
      // outputs nothing for them. Skip the whole row.
      if (!block.text.trim()) return null;
      // Host-classified status text (compression chatter, approval
      // resolution notes): a muted system line — no brand avatar, and no
      // copy/regenerate actions (it is not an assistant reply).
      if (block.system) {
        // /init index progress / completion / skip lines are folded into the
        // unified InitIndexCard mounted above the transcript — rendering them
        // here too would recreate the scattered inline text the card replaces.
        if (block.systemKind === "init-index") return null;
        return (
          <div className="system-note stream-in pl-0.5 text-ui-label leading-relaxed text-muted-foreground">
            <Markdown text={block.text} />
          </div>
        );
      }
      return (
        <div className="stream-in group">
          <div className={`assistant-row ${showAvatar ? "" : "assistant-continuation"}`}>
            {showAvatar && (
              <span className="assistant-avatar">
                {/* Real brand mark, consistent with the header logo */}
                <img src={logo} alt="" className="size-3.5" />
              </span>
            )}
            <div className="assistant-body relative text-ui-body leading-relaxed text-foreground/90">
              <AssistantText text={block.text} streamCaret={isLatest && turnActive} />
              {/* UI-audit 4.3 P1: ONE hover/focus action bar per message (copy /
                  regenerate / remember) — no icons welded to the text end. It
                  floats (absolute) so a hidden bar reserves no height. The
                  18px drop keeps its top edge inside the last line's leading
                  (22.75px line box on 14px text) instead of clipping
                  descenders, and stays inside the .cv-block wrapper's 20px
                  bottom clip allowance — at the old 14px allowance paint
                  containment sheared 4px off the buttons' bottom edge. */}
              {/* Copy / regenerate / remember are main-transcript affordances;
                  the flat live pane renders text content only. */}
              {canCopy && chrome !== "flat" && (
                <div className="pointer-events-none absolute bottom-0 right-1 z-10 flex translate-y-[18px] items-center gap-0.5 rounded-md bg-card px-1 opacity-0 shadow-card outline-1 outline-[color:var(--border)] transition-opacity duration-150 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100">
                  <IconButton
                    icon={copied ? <Check className="size-3 text-primary" /> : <Copy className="size-3" />}
                    label={copied ? t("已复制") : t("复制")}
                    size="sm"
                    onClick={() => copy(block.text)}
                  />
                  {isLatest && canCopy && canRegenerate && (
                    <IconButton
                      icon={<RefreshCw className="size-3" />}
                      label={t("重新生成")}
                      size="sm"
                      onClick={onRegenerate}
                    />
                  )}
                  {onRemember && (
                    <IconButton
                      icon={<Bookmark className="size-3" />}
                      label={t("记住这条")}
                      size="sm"
                      onClick={() => onRemember?.(block.text)}
                    />
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      );
    case "thought":
      return <ThoughtCard block={block} isLatest={isLatest} turnActive={turnActive} chrome={chrome} />;
    case "tool":
      return isSuperAgentActionsTool(block) ? (
        <SuperActionsToolCallCard block={block} />
      ) : isSuperAgentDispatchTool(block) ? (
        <SuperToolCallCard block={block} />
      ) : (
        <ToolCard block={block} chrome={chrome} />
      );
    case "subagent":
      return <SubAgentCard block={block} chrome={chrome} />;
    case "compression":
      return <CompressionCard block={block} chrome={chrome} />;
    case "injected":
      return <InjectedContextCard block={block} chrome={chrome} />;
    case "plan":
      return <TaskList block={block} chrome={chrome} />;
  }
});

/**
 * Offscreen tail-window tuning: a restored transcript mounts only the newest
 * TAIL_WINDOW blocks; scrolling toward the top mounts MOUNT_STEP more at a
 * time (see the sentinel IntersectionObserver in MessageListInner). 60 covers
 * a few viewport-heights of dense transcript without mounting a whole
 * multi-thousand-block session up front.
 */
const TAIL_WINDOW = 60;
const MOUNT_STEP = 60;

/** P2-16 restore-skeleton row shapes, cycled by index: right-aligned "user
 * bubble" bars alternate with left-aligned assistant text lines (varied
 * widths) so the placeholder block reads as a conversation coming back. */
const SKELETON_ROWS = [
  { align: "end", h: "h-7", w: "46%" },
  { align: "start", h: "h-4", w: "78%" },
  { align: "start", h: "h-4", w: "62%" },
  { align: "end", h: "h-7", w: "38%" },
  { align: "start", h: "h-4", w: "84%" },
  { align: "start", h: "h-4", w: "54%" },
] as const;

/** P0-4 empty-state examples: localized at render time (the locale arrives
 * with the first snapshot, later than module evaluation). */
const EXAMPLE_PROMPTS = [
  "帮我梳理这个仓库的结构与核心模块",
  "给核心模块补充单元测试",
  "分析这个报错的可能原因并给出修复方案",
];

/**
 * UI-audit 4.9: which host notice rides the sticky streaming pill.
 *
 * The rate-limit / stream-interrupt retries push a countdown toast while the
 * same turn keeps the 生成中 pill up — two stacked "something is happening"
 * indicators. The countdown rides the pill itself (message + live seconds)
 * and is skipped in the bottom toast stack, so the pair collapses into one.
 * The context-occupancy warning (立即压缩) merges the same way.
 *
 * Rules:
 * - Only a real generating turn may borrow the pill: during `initializing`
 *   the pill says 正在创建新会话, and during a compress turn it says 正在压缩.
 * - The pill must be on screen (a pending card or an empty transcript hides
 *   it) — a hidden pill must never swallow the toast.
 * - The countdown toast wins over the compress warning; the warning then
 *   keeps its own slot in the toast stack.
 * - The countdown toast with the LATEST deadline wins: consecutive retries
 *   overlap for a few ms (the next toast can arrive before the webview's
 *   deadline timer drops the previous one) — taking the first match would
 *   show the stale "第 1/3 次" message with a 0s countdown.
 * - A toast with an action other than 立即压缩 is never merged — the pill
 *   renders no action button, so the action would have no entry point.
 */
export function pickStreamingNotice(
  toasts: ToastItem[],
  turn: {
    status: SessionState["status"];
    compressing: boolean;
    initializing: boolean;
    /** Is the sticky pill actually on screen? */
    pillVisible: boolean;
  },
): ToastItem | undefined {
  if (!turn.pillVisible) return undefined;
  if (turn.status !== "streaming" || turn.compressing || turn.initializing) return undefined;
  let countdown: ToastItem | undefined;
  let warning: ToastItem | undefined;
  for (const t of toasts) {
    const actionId = t.action?.actionId;
    // The 立即压缩 action is suppressed while a turn owns the session
    // (compressActionHidden) — the warning text still rides the pill.
    if (actionId !== undefined && actionId !== "compress") continue;
    if (t.countdownDeadline !== undefined) {
      if (!countdown || t.countdownDeadline > (countdown.countdownDeadline ?? 0)) countdown = t;
    } else if (actionId === "compress" && !warning) {
      warning = t;
    }
  }
  return countdown ?? warning;
}

/** Stable fallback so the shallow comparison only sees a fresh array when the
 * host actually replaced it (MessageList gates state non-null, but the
 * selector must still answer if the snapshot is cleared mid-unmount). */
const EMPTY_BLOCKS: Block[] = [];

/**
 * The subset of `SessionState` this transcript paints. Selecting it shallowly
 * keeps unrelated metadata churn (usage ticks while streaming, the sub-session
 * board, toasts, MCP catalog …) from re-rendering the whole tree on every
 * snapshot; `blocks` identity is what streaming / history restoration mutates.
 *
 * `canReviewTurn` (shared/turn-changes.ts) reads a subset of these same
 * fields; the single narrowing assertion at its call site keeps its signature
 * untouched without widening this subscription back to the whole state.
 */
function useMessageListState() {
  return useChat(
    useShallow((s) => ({
      sessionId: s.state?.sessionId ?? null,
      blocks: s.state?.blocks ?? EMPTY_BLOCKS,
      checkpoints: s.state?.checkpoints,
      activeSessionId: s.state?.activeSessionId ?? null,
      replaying: s.state?.replaying ?? false,
      initializing: s.state?.initializing ?? false,
      initializingReason: s.state?.initializingReason ?? null,
      status: s.state?.status ?? "idle",
      compressing: s.state?.compressing ?? false,
      queue: s.state?.queue,
      pendingApproval: s.state?.pendingApproval ?? null,
      pendingQuestions: s.state?.pendingQuestions ?? null,
      pendingProfileSwitch: s.state?.pendingProfileSwitch ?? null,
      preInjectedContext: s.state?.preInjectedContext,
    })),
  );
}

function MessageListInner() {
  const state = useMessageListState();
  const turnsWithDiffs = useMemo(() => turnsWithChanges(state.blocks), [state.blocks]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const setHeaderScrolled = useChat((s) => s.setHeaderScrolled);
  // Everything inside the scroller (blocks + streaming indicator) lives in
  // this wrapper so a ResizeObserver on it sees EVERY content-height change.
  const contentRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);
  // Scroll events fire asynchronously after a scrollTop assignment: by the
  // time the handler runs, streaming DOM updates may already have grown
  // scrollHeight, so a naive distance-to-bottom check reads our own
  // follow-scroll as "user scrolled up" and kills stick-to-bottom (the
  // reported "回到最新 does nothing" bug). Record the scrollTop we set
  // programmatically; scroll events landing on that value are ours and must
  // not touch the stick state. Falls through if a user drag happens to land
  // within 1px of it — the next scroll event corrects the state.
  const programmaticTop = useRef<number | null>(null);
  // True while an animated (smooth) jump-to-latest is running; onScroll must
  // ignore stick-state updates during the animation so the button doesn't
  // flicker back mid-flight.
  const smoothScrolling = useRef(false);

  // --- offscreen history: suffix mounting window ----------------------------
  // Very long restored transcripts would mount (marked+DOMPurify per text
  // block) and lay out every block at once. `windowStart` is the absolute
  // block index below which history stays unmounted. It moves DOWN as the
  // user scrolls up (expandOlder mounts more history) and UP again while
  // streaming to keep the mounted tail bounded (trim effect below), so a
  // long-running session never accumulates an unbounded DOM. The effective
  // start is clamped to the block count so a stale window (session switched
  // to a shorter transcript) can never slice past the end.
  const MAX_WINDOW = TAIL_WINDOW * 2; // mounted-tail budget while streaming
  const [windowStart, setWindowStart] = useState(TAIL_WINDOW);
  // M1 P1-3 Focus view: a pure RENDER filter over the host transcript (the
  // host state is never modified). tool / thought / system / plan /
  // compression cards collapse; user + assistant text remain. The mounting
  // window, sentinel counts and empty-state all key off this filtered view.
  const focusMode = useChat((s) => s.focusMode);
  const visibleBlocks = useMemo(
    () => (focusMode ? state.blocks.filter((b) => b.kind === "user" || (b.kind === "text" && !b.system)) : state.blocks),
    [state.blocks, focusMode],
  );
  // 卡片是否真的会渲染：与 InitIndexCard 的 null 分支严格同口径（progress 或
  // init-index 状态行至少有一个）。列表据此决定锚点行在气泡隐藏后是否还要保留
  // .cv-block 包装 —— 既无气泡又无卡片时必须整行跳过，不能留空占位。
  const initProgress = useInitIndexProgress();
  const hasInitStatusLine = useMemo(
    () => state.blocks.some((b) => b.kind === "text" && b.system === true && b.systemKind === "init-index"),
    [state.blocks],
  );
  const showInitCard = initProgress !== null || hasInitStatusLine;
  // `/init` 统一卡片的锚点：第一条 init-index 说明行（宿主「正在生成项目索引…」
  // 或 CLI「AGENTS.md 已存在…」）——卡片落在这里才与后续思考/工具连成一条流。
  // 恢复的旧会话若没有状态行，退回 /init 用户消息本身；新会话未跑 init 则 -1。
  const initAnchorIndex = useMemo(() => {
    const statusIdx = visibleBlocks.findIndex(
      (b) => b.kind === "text" && b.system === true && b.systemKind === "init-index",
    );
    if (statusIdx >= 0) return statusIdx;
    return visibleBlocks.findIndex(isInitPromptBlock);
  }, [visibleBlocks]);
  // Turn-review entry anchor: the user block that opened each rendered
  // segment. Rendered at the segment's end so the entry stays visible at the
  // bottom of the latest turn instead of scrolling away above a long reply.
  const turnUserByIndex = useMemo(() => {
    let current: string | undefined;
    return visibleBlocks.map((block) => {
      if (block.kind === "user") current = block.id;
      return current;
    });
  }, [visibleBlocks]);
  // M3 P0-1: index the turn checkpoints by their anchor user-block id so each
  // user bubble can look up its own rollback entry in O(1).
  const checkpointByBlockId = useMemo(() => {
    const map = new Map<string, CheckpointUi>();
    for (const c of state.checkpoints ?? []) map.set(c.userBlockId, c);
    return map;
  }, [state.checkpoints]);
  const total = visibleBlocks.length;
  const start = Math.min(windowStart, total);
  const sentinelRef = useRef<HTMLDivElement>(null);
  // Scroll compensation for expansion: expandOlder() records the
  // distance-from-bottom (scrollHeight - scrollTop); the layout effect
  // restores it after the newly mounted blocks shift content down, keeping
  // the viewport visually anchored on the same blocks.
  const bottomDistance = useRef<number | null>(null);

  // Session switch / history restore: collapse back to the tail window.
  // Layout effect (not useEffect) so the trimmed list is painted on the first
  // commit — a plain effect would show one frame of a stale/empty slice when
  // the previous session left windowStart larger than the new block count.
  useLayoutEffect(() => {
    setWindowStart(Math.max(0, visibleBlocks.length - TAIL_WINDOW));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 仅在会话/回放/焦点视图切换时重置窗口，不随消息块数量变化重触发
  }, [state.activeSessionId, state.replaying, focusMode]);

  const expandOlder = useCallback(() => {
    const el = scrollRef.current;
    if (el) bottomDistance.current = el.scrollHeight - el.scrollTop;
    setWindowStart((s) => Math.max(0, s - MOUNT_STEP));
  }, []);

  useLayoutEffect(() => {
    const dist = bottomDistance.current;
    if (dist === null) return;
    bottomDistance.current = null;
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight - dist;
  });

  // Auto-expand: when the sentinel (placeholder above the mounted window)
  // approaches the viewport top, mount another MOUNT_STEP of history.
  // Re-created per `start` so one intersection expands exactly one step.
  useEffect(() => {
    if (start <= 0) return;
    const el = sentinelRef.current;
    const root = scrollRef.current;
    if (!el || !root) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) expandOlder();
      },
      { root, rootMargin: "480px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [start, expandOlder]);

  const scrollToBottom = useCallback((smooth = false) => {
    const el = scrollRef.current;
    if (!el) return;
    if (smooth && "scrollTo" in el) {
      // Animated jump-to-latest. Suppress stick-state updates during the
      // animation so the jump button doesn't flicker back mid-flight.
      smoothScrolling.current = true;
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
      window.setTimeout(() => {
        smoothScrolling.current = false;
      }, 500);
      programmaticTop.current = el.scrollTop; // pre-animation value
      return;
    }
    el.scrollTop = el.scrollHeight;
    programmaticTop.current = el.scrollTop; // post-clamp actual value
  }, []);

  const [showJump, setShowJump] = useState(false);
  // M4 P1-9: the user bubble whose inline editor is open (at most one at a
  // time). While set, the floating "jump to latest" pill hides — it is a
  // z-20 bottom-right overlay and would sit on top of the editor's action
  // row for a bubble near the viewport bottom.
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);
  const handleEditingChange = useCallback((blockId: string, editing: boolean) => {
    setEditingBlockId((prev) =>
      editing ? blockId : prev === blockId ? null : prev,
    );
  }, []);

  // Streaming-tail trim: while the user is reading new content at the bottom,
  // the mounted window must stay bounded — otherwise a long session appends
  // blocks forever and the offscreen-mounting optimization (which only fires
  // on session restore / scroll-up expansion) never re-prunes. When the
  // MOUNTED count exceeds the MAX_WINDOW budget AND the view is pinned to the
  // bottom, slide windowStart forward and re-anchor; if the user has scrolled
  // up to read history, do nothing (respect their position — the sentinel
  // above will expand history on demand as before).
  // Runs after EVERY commit: the trim must also re-arm when the user RETURNS
  // to the bottom (onScroll flips stickToBottom → setShowJump(false) renders,
  // but total/start are unchanged so a deps-keyed effect would never re-run).
  // The guards below are O(1); the trim itself fires at most once per budget
  // breach, so per-render evaluation is cheap.
  useEffect(() => {
    if (total - start <= MAX_WINDOW) return;
    if (!stickToBottom.current) return;
    setWindowStart((s) => Math.max(s, total - MAX_WINDOW));
    // Pinned trim: the bottom edge is shared by old and new blocks, so after
    // the head is cut the viewport must simply stay at the (new) bottom —
    // NO bottomDistance compensation here. Recording dist pre-trim and
    // restoring it post-trim raced the async onScroll: the restore's scroll
    // event landed with a stale programmaticTop, read the mid-trim
    // scrollHeight as "user scrolled up" and froze the trim (measured:
    // stickToBottom flipped false right after the first trim). scrollToBottom
    // stamps programmaticTop, so the async scroll event is consumed instead.
    scrollToBottom();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 刻意不写依赖数组：每次提交都要重跑裁剪守卫；回调仅读 ref 与稳定函数
  });
  // Follow-scroll trigger: a ResizeObserver on the content wrapper catches
  // EVERY growth path — streamed text, tool-card status/output flips,
  // SubAgent entry updates, plan changes, async image loads. The previous
  // block-shape deps (length/kind/last-text-length) missed all of those, so
  // the transcript stopped following the moment a tool card updated.
  // The scroller itself is observed too: its height changes on panel resize
  // or approval/question card mount/unmount (rendered outside the scroll
  // area), which can flip content between fitting and overflowing WITHOUT a
  // scroll event — the header shadow flag must re-sync there.
  useEffect(() => {
    const el = contentRef.current;
    const scroller = scrollRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      if (stickToBottom.current) scrollToBottom();
      syncHeaderScrolled();
    });
    // border-box: the floating approval/question card changes the content's
    // padding-bottom via --pending-card-h; a content-box observation (the
    // default) does not fire on padding changes, so in stick-to-bottom mode
    // the newest message would stay pinned under the card instead of
    // scrolling clear of it.
    ro.observe(el, { box: "border-box" });
    if (scroller) ro.observe(scroller);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 观察器只挂载一次；回调仅读 ref 并调用滚动/头部同步函数，重复订阅无意义
  }, []);

  // Session switch / history restore: jump to the end of the recovered
  // transcript and re-enable stick-to-bottom (the user may have been
  // scrolled up in the previous session).
  useEffect(() => {
    stickToBottom.current = true;
    setShowJump(false);
    const raf = requestAnimationFrame(() => scrollToBottom());
    return () => cancelAnimationFrame(raf);
  }, [state.activeSessionId, state.replaying]);

  // Prompt sent: force the jump to the live turn regardless of the current
  // scroll position (see promptSeq on ChatStore for why). The user block
  // itself arrives a round-trip later; re-arming stickToBottom here makes the
  // RO follow pick it up on arrival.
  const promptSeq = useChat((s) => s.promptSeq);
  useEffect(() => {
    if (promptSeq === 0) return;
    stickToBottom.current = true;
    setShowJump(false);
    scrollToBottom();
  }, [promptSeq, scrollToBottom]);

  // Approval / question cards render OUTSIDE the scroll area (App.tsx), so
  // unmounting either of them never touches the content RO — the scroll
  // container just grows by the card height, leaving the transcript tail
  // floating above an empty gap. Both answers reseed the agent (semantically
  // "continue", like sending a prompt), so any card disappearing re-anchors
  // the viewport. This fixed the reported "answering the question card doesn't
  // scroll to the latest message" bug; the approval card shares the exact same
  // layout.
  const prevApproval = useRef(state.pendingApproval);
  const prevQuestions = useRef(state.pendingQuestions);
  useEffect(() => {
    const approvalCleared = prevApproval.current !== null && state.pendingApproval === null;
    const questionsCleared = prevQuestions.current !== null && state.pendingQuestions === null;
    prevApproval.current = state.pendingApproval;
    prevQuestions.current = state.pendingQuestions;
    if (!approvalCleared && !questionsCleared) return;
    stickToBottom.current = true;
    setShowJump(false);
    const raf = requestAnimationFrame(() => scrollToBottom());
    return () => cancelAnimationFrame(raf);
  }, [state.pendingApproval, state.pendingQuestions, scrollToBottom]);

  /** Re-sync the header shadow flag from the current scroll position.
   * Scroll events alone miss resizes: when the panel is resized (or a card
   * above/below changes layout) and content flips between "fits" and
   * "overflows" WITHOUT firing a scroll event, the browser clamps scrollTop
   * silently — the flag would stay stale until the next scroll. Resize
   * observers below call this too. zustand's Object.is compare makes
   * same-value sets free. */
  function syncHeaderScrolled() {
    const el = scrollRef.current;
    if (!el) return;
    setHeaderScrolled(el.scrollTop > 4);
  }

  function onScroll() {
    const el = scrollRef.current;
    if (!el) return;
    if (smoothScrolling.current) return; // mid animated jump; state already set
    if (programmaticTop.current !== null && Math.abs(el.scrollTop - programmaticTop.current) < 1) {
      programmaticTop.current = null; // consume once: our own follow-scroll
      return;
    }
    programmaticTop.current = null;
    syncHeaderScrolled();
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
    stickToBottom.current = nearBottom;
    setShowJump(!nearBottom);
  }

  const turnActive =
    state.status === "streaming" && !state.replaying && !state.initializing;

  // Last user prompt + a regenerate handler: the webview sends a host-backed
  // `regenerate` message; the host re-runs the preceding user prompt (it owns
  // transcript state, so it extracts the text rather than the webview).
  const lastUserText = useMemo(() => {
    for (let i = total - 1; i >= 0; i--) {
      const b = state.blocks[i]!;
      if (b.kind === "user") return b.text;
    }
    return null;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 仅以 total 为键：用户消息只会追加，新文本必然伴随 total 增长；
    // blocks 引用每次 patch 都会变，若作依赖会让反向扫描被反复触发
  }, [total]);

  const canRegenerate =
    !turnActive &&
    state.status !== "connecting" &&
    !state.replaying &&
    !state.initializing &&
    !state.pendingApproval &&
    !state.pendingQuestions &&
    lastUserText !== null;

  // Stable identity — BlockView is memo'd, so a fresh arrow per render would
  // re-render every mounted block on each streaming chunk and defeat the
  // tail-only repaint the memo + block.id keys exist for.
  const onRegenerate = useCallback(() => {
    useChat.getState().send({ type: "regenerate" });
  }, []);

  const onRemember = useCallback((text: string) => {
    useChat.getState().requestMemoryDraft(text);
  }, []);

  const streamingPillVisible =
    (state.status === "streaming" || state.initializing) &&
    !state.pendingApproval &&
    !state.pendingQuestions &&
    !state.replaying &&
    // Focus view filters tool / thought / system blocks out of `visibleBlocks`;
    // a turn that currently owns only those blocks must still show the pill.
    // Key off the unfiltered transcript instead.
    state.blocks.length > 0;
  // UI-audit 4.9: the host notices that may RIDE the sticky streaming pill
  // instead of stacking a second indicator above it — the compress warning
  // (pre-existing) and the rate-limit / stream-interrupt countdown retries
  // (new). The picked notice is skipped in the Toasts stack, so exactly one
  // indicator is on screen. Rules live in pickStreamingNotice.
  const mergedNotice = useChat((s) =>
    pickStreamingNotice(s.toasts, {
      status: state.status,
      compressing: state.compressing,
      initializing: state.initializing,
      pillVisible: streamingPillVisible,
    }),
  );
  // The 立即压缩 action must not be offered while a turn owns the session:
  // the host refuses concurrent compressions (runCompressTurn returns on
  // streaming/initializing), so a visible button would only be a dead click
  // during a long turn. The warning text stays informative either way.
  const compressActionHidden =
    state.status === "streaming"
    || state.status === "connecting"
    || state.compressing
    || state.initializing
    || state.replaying;

  // The bottom notification band (streaming pill / restore-history pill) floats
  // ABOVE the transcript: it is absolute in the overlay, not sticky inside the
  // scroll flow. A sticky band gets pinned at the scroller's padding edge and
  // lifts INTO the newest message — measured 2026-10-22, the pill covered ~28px
  // of the last bubble's bottom. The band's height plus a breathing gap is
  // mirrored into --stream-pill-h, which the content's bottom padding AND the
  // toast stack both ride above, so the newest message and the notices never
  // sit under the band whatever the scroll position (user screenshot 2026-10-21:
  // the context-warning pill sat on top of the merged retry pill).
  const overlayRef = useRef<HTMLDivElement>(null);
  const bandRef = useRef<HTMLDivElement>(null);
  const bandVisible = streamingPillVisible || state.replaying;
  useEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay) return;
    const band = bandRef.current;
    if (!bandVisible || !band) {
      overlay.style.removeProperty("--stream-pill-h");
      return;
    }
    // +12px breathing: the same var drives the content's bottom padding, so the
    // newest message keeps a visible gap from the pill instead of butt-touching
    // it. The toast stack rides on the same var.
    const apply = () => overlay.style.setProperty("--stream-pill-h", `${band.offsetHeight + 12}px`);
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(band);
    return () => ro.disconnect();
    // Both flags are listed: the band element swaps between the streaming and
    // restore wrappers while `bandVisible` stays true, so the observer must be
    // re-attached to the newly mounted element.
  }, [streamingPillVisible, state.replaying]);

  return (
    <div className="relative min-h-0 flex-1" ref={overlayRef}>
      <div className="message-scroll h-full overflow-y-auto px-3 pb-4 pt-3" ref={scrollRef} onScroll={onScroll}>
        {/* --pending-card-h: height of the floating approval/question card
            overlay (set by App's ResizeObserver on the shared wrapper). The
            card floats over this scroller, so the content reserves its height
            as bottom padding — otherwise the newest message would sit
            permanently under the card. --stream-pill-h does the same for the
            floating bottom band (height + breathing gap, set above): the pill
            floats over the scroller's bottom edge, so the content reserves its
            clearance here and the newest message keeps a visible gap from it.
            --super-bar-h is the top-edge counterpart: the Super Agent bar
            floats over the scroller's top, so the first message must start
            below it. */}
        <div
          ref={contentRef}
          className="space-y-3"
          style={{
            paddingTop: "var(--super-bar-h, 0px)",
            paddingBottom: "calc(0.25rem + var(--pending-card-h, 0px) + var(--stream-pill-h, 0px))",
          }}
        >
          {state.blocks.length === 0 && !state.replaying && (
            <div className="empty-state stream-in">
              <div className="empty-state-logo">
                {/* Real brand mark, consistent with the header logo */}
                <img src={logo} alt="" className="size-8" />
              </div>
              {/* UI-audit 4.3 P1: quiet empty state — one sentence, three plain
                  example lines, one bottom hint; no glow panel, no float. */}
              <div className="text-ui-title font-semibold text-foreground">
                {t("有什么可以帮你？")}
              </div>
              <div className="mt-3 flex flex-col items-stretch gap-1.5">
                {EXAMPLE_PROMPTS.map((ex) => (
                  <Button
                    key={ex}
                    variant="canvas"
                    className="justify-start rounded-lg text-muted-foreground hover:bg-surface hover:text-foreground"
                    icon={<Sparkles className="size-3 shrink-0 text-primary/70" />}
                    onClick={() => useChat.getState().requestDraft(t(ex))}
                  >
                    <span className="truncate">{t(ex)}</span>
                  </Button>
                ))}
              </div>
              <p className="mt-3 text-ui-caption leading-relaxed text-muted-foreground/80">
                {t("输入 / 查看命令 · @ 引用文件")}
              </p>
              {state.preInjectedContext && state.preInjectedContext.items.length > 0 && (
                <PreInjectedContextSummary value={state.preInjectedContext} />
              )}
            </div>
          )}
          {start > 0 && (
            // Sentinel + manual affordance: the IntersectionObserver mounts
            // more history when this approaches the viewport; the button is
            // the explicit fallback (and shows how much is still hidden).
            <div ref={sentinelRef} className="flex justify-center">
              <FloatChip
                className="text-muted-foreground hover:bg-surface hover:text-foreground"
                onClick={expandOlder}
              >
                <ChevronUp className="size-3" />
                {t("展开更早 {0} 条消息", start)}
              </FloatChip>
            </div>
          )}
          {visibleBlocks.slice(start).map((block, offset) => {
            const index = start + offset;
            const turnId = turnUserByIndex[index];
            const atTurnEnd = index === total - 1 || visibleBlocks[index + 1]?.kind === "user";
            const prev = index > 0 ? visibleBlocks[index - 1] : undefined;
            const showAvatar =
              prev === undefined ||
              prev.kind !== "text" ||
              (prev.kind === "text" && prev.system === true);
            // 普通模式下 /init 只是命令触发器，气泡不渲染；卡片仍落在锚点行。
            // focusMode 保留气泡：空状态按 state.blocks 判定，仅含 /init 的会话
            // 隐藏后会整屏空白。
            const hideInitBubble = !focusMode && isInitPromptBlock(block);
            const cardHere = index === initAnchorIndex && showInitCard;
            const reviewHere =
              !!atTurnEnd && !!turnId && turnsWithDiffs.has(turnId) && canReviewTurn(state as SessionState, turnId);
            // 气泡隐藏后，若这一行既没有卡片也没有审阅入口，整行不渲染。
            // 空 .cv-block 的负 margin 虽抵消 padding，但 content-visibility:auto
            // 仍会为离屏空块预留 contain-intrinsic-size，形成无意义空白。
            if (hideInitBubble && !cardHere && !reviewHere) return null;
            return (
              <div key={block.id ?? `idx-${index}`} className="cv-block">
                {!hideInitBubble && (
                  <BlockView
                    block={block}
                    isLatest={index === total - 1}
                    turnActive={turnActive}
                    canCopy={!state.replaying}
                    canRegenerate={canRegenerate && index === total - 1}
                    checkpoint={block.kind === "user" && block.id ? checkpointByBlockId.get(block.id) : undefined}
                    showAvatar={showAvatar}
                    canDelete={
                      !state.replaying &&
                      !state.initializing &&
                      state.status !== "connecting" &&
                      state.status !== "streaming" &&
                      !state.pendingApproval &&
                      !state.pendingQuestions
                    }
                    onRegenerate={onRegenerate}
                    onRemember={onRemember}
                    onEditingChange={handleEditingChange}
                  />
                )}
                {cardHere && <InitIndexCard progress={initProgress} />}
                {reviewHere && (
                  <TurnChanges key={turnId} sessionId={state.sessionId!} userBlockId={turnId!} />
                )}
              </div>
            );
          })}
          {state.replaying && (
            // P2-16: restore skeleton — the panel used to sit blank until
            // the replayed burst landed. Placeholder rows echo the transcript
            // rhythm (right-aligned user bubbles alternating with left
            // assistant lines, varied widths) so "more coming" reads as
            // conversation, not a striped table; purely decorative.
            <div aria-hidden="true" className="pointer-events-none mt-3 flex flex-col gap-3 opacity-60">
              {Array.from({ length: Math.min(8, Math.max(5, Math.ceil(total / 4))) }, (_, i) => {
                const row = SKELETON_ROWS[i % SKELETON_ROWS.length]!;
                return (
                  <div key={`skel-${i}`} className={`flex ${row.align === "end" ? "justify-end" : "justify-start"}`}>
                    <div
                      className={`${row.h} skeleton-bar ${
                        row.align === "end" ? "rounded-2xl rounded-br-lg" : "rounded-lg"
                      } bg-surface/70`}
                      style={{ width: row.w }}
                    />
                  </div>
                );
              })}
            </div>
          )}
          {/* P1-11: queued-message echo — right after the transcript tail so
              pressing Enter mid-turn gives instant feedback IN the transcript
              (the QueueStrip sits above the composer and is easy to miss).
              Rides the host's queue array directly: an entry vanishes the
              moment the host dequeues it, no client-side matching.
              cv-block is NOT cosmetic: transcript rows pad +14px and fold
              -14px of margin, so a bare wrapper here would butt against the
              bubble above (measured 0px vs the 14px rhythm elsewhere). */}
          {(state.queue ?? []).map((q) => (
            <div key={q.id} className="cv-block stream-in flex justify-end">
              <div className="flex max-w-[85%] items-start gap-1.5 rounded-2xl rounded-br-lg border border-dashed border-border bg-surface/40 px-3 py-2 text-ui-body leading-relaxed text-muted-foreground">
                <span className="min-w-0 whitespace-pre-wrap break-words opacity-70">
                  {q.text || t("（附件消息）")}
                </span>
                <span className="mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-full bg-primary/15 px-1.5 py-px text-ui-caption font-medium text-primary">
                  <ListOrdered className="size-2.5" /> {t("排队中")}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
      {streamingPillVisible && (
        // Floating band ABOVE the transcript (absolute in the overlay, not
        // sticky in the scroll flow): pinned sticky lifted the band INTO the
        // newest bubble; the content now reserves its clearance via
        // --stream-pill-h. Stays visible while new content streams above it.
        // pointer-events-none: the composer's upward-opening mode dropdown
        // expands into this area — the pill must not steal its clicks. The
        // merged warning is non-interactive while a turn runs (its
        // 立即压缩 action is hidden), so it stays click-through too.
        // P2-19: offset rides above a mounted pending card
        // (--pending-card-h) instead of being covered by it.
        <div
          className="absolute inset-x-0 z-10 flex justify-center py-1.5 pointer-events-none"
          style={{ bottom: "calc(0.5rem + var(--pending-card-h, 0px))" }}
          ref={bandRef}
        >
          <FloatPill tone={mergedNotice ? "warning" : "primary"} size="sm">
            <Loader2 className="size-3 animate-spin" />
            {state.initializing
              ? initializingLabel(state.initializingReason)
              : mergedNotice
                ? (
                  <>
                    {mergedNotice.message}
                    {mergedNotice.countdownDeadline !== undefined && (
                      <CountdownSeconds deadline={mergedNotice.countdownDeadline} />
                    )}
                  </>
                )
                : state.compressing
                  ? t("正在压缩")
                  : t("正在生成")}
          </FloatPill>
        </div>
      )}
      {state.replaying && (
        // History restore indicator — dedicated UI (not a transcript block),
        // so it never mixes with the restored content or grows copy icons.
        // P2-19: rides above a mounted pending card, same as the streaming
        // pill.
        <div
          className="pointer-events-none absolute inset-x-0 z-10 flex justify-center py-1.5"
          style={{ bottom: "calc(0.5rem + var(--pending-card-h, 0px))" }}
          ref={bandRef}
        >
          <FloatPill tone="primary" size="sm">
            <Loader2 className="size-3 animate-spin" />
            {t("正在恢复历史会话…")}
          </FloatPill>
        </div>
      )}
      {showJump && !editingBlockId && (
        <FloatChip
          className="jump-pulse absolute right-4 z-20"
          style={{ bottom: "calc(0.75rem + var(--pending-card-h, 0px))" }}
          onClick={() => {
            stickToBottom.current = true;
            scrollToBottom(true);
            setShowJump(false);
          }}
        >
          <ArrowDown className="inline size-3 align-[-1px]" />
          {t("回到最新")}
        </FloatChip>
      )}
      <ToastStack
        skipToastId={mergedNotice?.id}
        suppressCompressAction={compressActionHidden}
        rideBand={bandVisible}
      />
    </div>
  );
}

// Zero-prop memo wrapper: MessageList still subscribes the snapshot identity
// (it feeds the boundary's resetKey), but that must not drag the transcript
// tree along — the inner shallow subscription drives every real update.
const MemoMessageListInner = memo(MessageListInner);

export function MessageList() {
  const state = useChat((s) => s.state);
  if (!state) return null;
  // Inline boundary: a transcript render throw (e.g. markdown parsing a
  // pathological streaming chunk) must not unmount the header/composer, let
  // alone the whole panel. resetKey is the state reference — new on every
  // snapshot/blockPatch — so the next host update auto-retries the render;
  // a transient bad chunk heals without reopening the tab.
  return (
    <ErrorBoundary variant="inline" resetKey={state}>
      <MemoMessageListInner />
    </ErrorBoundary>
  );
}