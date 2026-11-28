import {
  Children,
  cloneElement,
  useEffect,
  isValidElement,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type InputHTMLAttributes,
  type KeyboardEvent as ReactKeyboardEvent,
  type MutableRefObject,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type Ref,
  type TextareaHTMLAttributes,
} from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  ArrowLeft,
  Brain,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  CircleDot,
  Eye,
  EyeOff,
  ExternalLink,
  FileCode2,
  HelpCircle,
  ImageOff,
  Info,
  Loader2,
  Search,
  Square,
  X,
  XCircle,
} from "lucide-react";
import { useChat, type ToastItem } from "../store";
import { t } from "../i18n";

/* Shared visual primitives ported from the UI reference design. */

/** Visible, non-disabled focusable elements within a container (focus trap + initial focus). */
export function getFocusable(container: HTMLElement): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((el) => el.offsetParent !== null);
}

/**
 * Open-modal stack (mount order = z-order for same-layer modals). ModalShell's
 * ESC/Tab handling is document-level; when a ConfirmDialog stacks on the
 * settings modal, only the TOP instance may react — otherwise one ESC closes
 * both layers and the two focus traps fight over Tab.
 */
const modalStack: symbol[] = [];

/**
 * Shared centered-modal shell for the settings surface (API config / MCP
 * servers / approval policies / profile-switch). Converges the backdrop,
 * ESC-to-close, Tab focus trap, mount-focus + unmount-restore, and the header
 * (optional back arrow + icon + title + close button) that the four cards
 * previously each re-implemented with subtly different behavior — a major
 * source of the settings版块's "every dialog feels different" fragmentation.
 *
 * - `onClose`: ESC / backdrop click / header X. The profile-switch dialog
 *   passes its cancel handler here (Esc == cancel the whole switch).
 * - `onBack`: when set, the header shows a back arrow instead of the icon
 *   (list ⇄ editor navigation inside a section).
 * - `dismissible`: false suppresses the X and the backdrop/Esc close (the
 *   mandatory unauthenticated setup view).
 * - `initialFocus`: "input" (default) focuses the first text control; "first"
 *   focuses the first focusable (choice dialogs).
 */
export function ModalShell({
  title,
  icon,
  onClose,
  onBack,
  onEscape,
  dismissible = true,
  ariaLabel,
  role = "dialog",
  initialFocus = "input",
  wide = false,
  className,
  footer,
  children,
}: {
  title: ReactNode;
  icon?: ReactNode;
  onClose: () => void;
  onBack?: (() => void) | null;
  /** Overrides ESC (e.g. settings sub-pages: Esc goes back, not close). */
  onEscape?: () => void;
  dismissible?: boolean;
  ariaLabel: string;
  role?: "dialog" | "alertdialog";
  initialFocus?: "input" | "first";
  wide?: boolean;
  /** Extra class on the modal surface (e.g. the settings modal's width). */
  className?: string;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const backdropRef = useRef<HTMLDivElement>(null);
  // Stack token: stable per mount, identifies this modal in modalStack.
  const stackToken = useRef(Symbol("modal"));
  useEffect(() => {
    const token = stackToken.current;
    modalStack.push(token);
    const prevFocus = document.activeElement as HTMLElement | null;
    const container = backdropRef.current;
    if (container) {
      const focusables = getFocusable(container);
      // A section can pin the initial focus with data-autofocus (e.g. the
      // primary option of a choice dialog — without it "first" lands on the
      // header's close button, which DOM-orders before the body).
      const pinned = container.querySelector<HTMLElement>("[data-autofocus]");
      if (pinned && focusables.includes(pinned)) {
        pinned.focus();
      } else if (initialFocus === "input") {
        (focusables.find((el) => el.tagName === "INPUT" || el.tagName === "SELECT" || el.tagName === "TEXTAREA") ??
          focusables[0])?.focus();
      } else {
        focusables[0]?.focus();
      }
    }
    return () => {
      const at = modalStack.indexOf(token);
      if (at >= 0) modalStack.splice(at, 1);
      prevFocus?.focus?.();
    };
    // Mount-only: the trap must not re-steal focus when the content re-renders.
  }, []);

  useEffect(() => {
    // Document-level ESC/Tab handling: the old per-div onKeyDown missed keys
    // whenever focus sat outside the modal (e.g. right after clicking a
    // button that unmounted — focus falls back to body, which never bubbles
    // through the backdrop). Registered on mount only; ESC must
    // stopPropagation so the window's "Esc stops generation" listener never
    // sees it.
    const onKey = (e: KeyboardEvent) => {
      if (e.isComposing) return;
      const container = backdropRef.current;
      if (!container) return;
      // Only the topmost open modal reacts (see modalStack).
      if (modalStack[modalStack.length - 1] !== stackToken.current) return;
      if (e.key === "Escape") {
        // A non-dismissible modal still owns ESC: swallow it so the global
        // "Esc stops generation" shortcut cannot fire behind the modal.
        e.preventDefault();
        e.stopPropagation();
        if (onEscape) onEscape();
        else if (dismissible) onClose();
        return;
      }
      if (e.key === "Tab") {
        const inside = container.contains(document.activeElement);
        const focusables = getFocusable(container);
        if (focusables.length === 0) return;
        if (!inside) {
          // Focus escaped the modal (unmounted trigger, editor click): pull it back.
          e.preventDefault();
          focusables[0]!.focus();
          return;
        }
        const first = focusables[0]!;
        const last = focusables[focusables.length - 1]!;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
    // onClose/onEscape close over section state (e.g. the settings shell's
    // sectionHeader); re-registering keeps the closures current.
  }, [dismissible, onClose, onEscape]);

  return (
    <div
      ref={backdropRef}
      className="auth-backdrop"
      role={role}
      aria-modal="true"
      aria-label={ariaLabel}
      tabIndex={-1}
      onMouseDown={(e) => {
        if (dismissible && e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`auth-modal acrylic-pop${wide ? " auth-modal-wide @container" : ""}${className ? ` ${className}` : ""}`}>
        <div className="flex shrink-0 items-center gap-2 border-b border-border/60 bg-panel/50 px-3 py-2 backdrop-blur-md">
          {onBack ? (
            <IconButton
              icon={<ArrowLeft className={ICON_INLINE} />}
              label={t("返回列表")}
              size="sm"
              className="-ml-1"
              onClick={onBack}
            />
          ) : (
            icon
          )}
          <span className="min-w-0 truncate text-ui-title font-semibold">{title}</span>
          {dismissible && (
            <IconButton
              icon={<X className={ICON_INLINE} />}
              label={t("关闭")}
              size="sm"
              className="ml-auto"
              onClick={onClose}
            />
          )}
        </div>
        {children}
        {footer}
      </div>
    </div>
  );
}

/**
 * Live countdown to a deadline (epoch ms). Re-renders once per second while
 * pending; the ratio (remaining / original window) feeds a proportional bar.
 * The interval is keyed on `deadline` so a fresh card restarts the clock.
 */
export function useCountdown(deadline: number, timeoutMs: number): {
  remainingMs: number;
  ratio: number;
} {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [deadline]);
  const remainingMs = Math.max(0, deadline - now);
  const ratio = timeoutMs > 0 ? Math.min(1, Math.max(0, remainingMs / timeoutMs)) : 0;
  return { remainingMs, ratio };
}

/** "mm:ss" countdown text (tabular so the digits don't jitter). */
export function formatCountdown(remainingMs: number): string {
  const totalSec = Math.ceil(remainingMs / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/**
 * Auto-expiry indicator for approval/question cards: a thin proportional bar
 * plus the remaining time. Turns warning (≤60s) then destructive (≤15s) so
 * the user can see at a glance that a card is about to auto-answer.
 *
 * Progressive disclosure: a strip that shrinks every second for five minutes
 * manufactures urgency on a decision that is not actually time-critical. While
 * the window is still minutes away it is replaced by one muted caption line
 * (pass `quietLabel`, e.g. t("自动拒绝")); the bar only joins in the final
 * minute, where reading it changes what the user does next.
 */
export function CountdownBar({
  deadline,
  timeoutMs,
  quietLabel,
  className = "",
}: {
  deadline: number;
  timeoutMs: number;
  /** Translated auto-action phrase for the quiet line (t("自动拒绝") etc.). */
  quietLabel?: string;
  /** Extra classes on the outer element (compact hosts override the card padding). */
  className?: string;
}) {
  const { remainingMs, ratio } = useCountdown(deadline, timeoutMs);
  const urgent = remainingMs <= 15_000;
  const warning = remainingMs <= 60_000;
  if (quietLabel && !warning) {
    return (
      <p className={`px-3 pb-2 text-ui-caption leading-snug text-muted-foreground ${className}`}>
        {t("约 {0} 分钟后{1}", Math.ceil(remainingMs / 60_000), quietLabel)}
      </p>
    );
  }
  const barColor = urgent ? "bg-destructive" : warning ? "bg-warning" : "bg-primary";
  const textClass = urgent ? "text-destructive" : warning ? "text-warning" : "text-muted-foreground";
  return (
    <div className={`flex items-center gap-2 px-3 pb-2 ${className}`}>
      <div className="h-[3px] flex-1 overflow-hidden rounded-full bg-border/40">
        <div
          className={`h-full rounded-full transition-[width] duration-1000 ease-linear ${barColor}`}
          style={{ width: `${ratio * 100}%` }}
        />
      </div>
      <span
        className={`shrink-0 font-mono text-ui-caption tabular-nums transition-colors duration-300 ${textClass}`}
      >
        {formatCountdown(remainingMs)}
      </span>
    </div>
  );
}

/**
 * Fuzzy match score for dropdown search (model list etc.): higher ranks
 * first, null = no match. Case-insensitive subsequence — "g53f" matches
 * "glm-5.3-flash-free". Ranking prefers substring hit > boundary-anchored
 * characters > scattered subsequence; contiguous runs and shorter targets
 * rank higher. Empty query matches everything with score 0.
 */
export function fuzzyScore(query: string, target: string): number | null {
  const q = query.toLowerCase();
  const t = target.toLowerCase();
  if (q.length === 0) return 0;
  const exact = t.indexOf(q);
  if (exact >= 0) return 1000 - exact * 10 - Math.min(t.length, 100);
  let score = 0;
  let ti = 0;
  let prev = -2;
  for (let qi = 0; qi < q.length; qi++) {
    const found = t.indexOf(q[qi]!, ti);
    if (found < 0) return null;
    if (found === prev + 1) score += 20; // contiguous run bonus
    if (found === 0 || /[^a-z0-9]/.test(t[found - 1]!)) score += 10; // boundary bonus
    prev = found;
    ti = found + 1;
  }
  return score + 100 - Math.min(t.length, 100); // subsequence baseline + shorter-target bonus
}

const CHIP_TONES: Record<string, string> = {
  muted: "bg-surface text-muted-foreground",
  success: "bg-success/15 text-success",
  warning: "bg-warning/15 text-warning",
  danger: "bg-destructive/15 text-destructive",
  primary: "bg-primary/18 text-primary",
  info: "bg-info/15 text-info",
};

export function Chip({
  children,
  tone = "muted",
  className = "",
  title,
  truncate = false,
  ariaLabel,
}: {
  children: ReactNode;
  tone?: "muted" | "success" | "warning" | "danger" | "primary" | "info";
  className?: string;
  /** Optional hover explanation — a chip is too small to carry its own caveat. */
  title?: string;
  /** Let the chip shrink and ellipsize its label. Use for dynamic values in
   * tight rows (e.g. a subagent type); static chips keep their shrink-0. */
  truncate?: boolean;
  /**
   * Accessible name for a chip whose visible content is not self-describing
   * (e.g. an icon + a bare number). A plain `span` ignores `aria-label`, so
   * the chip takes `role="img"` — its contents become presentational and the
   * label is what a screen reader announces.
   */
  ariaLabel?: string;
}) {
  return (
    <span
      title={title}
      role={ariaLabel ? "img" : undefined}
      aria-label={ariaLabel}
      className={`chip-fade inline-flex ${truncate ? "min-w-0" : "shrink-0"} items-center gap-1 rounded-full px-2 py-0.5 text-ui-caption font-medium tracking-wide transition-colors duration-300 ${CHIP_TONES[tone]}${className ? ` ${className}` : ""}`}
    >
      {truncate ? <span className="truncate">{children}</span> : children}
    </span>
  );
}

/**
 * Small `?` help affordance: hover/focus opens a `role="tooltip"` bubble.
 * The bubble is portaled to document.body and placed in viewport coordinates
 * (clamped inside the viewport, flipping above the trigger when the bottom
 * edge runs out) — cards, settings groups and scroll containers all carry
 * overflow-hidden clips that sheared the old in-subtree absolute bubble at
 * card/panel edges (the acrylic layers also trap a plain `fixed` descendant,
 * same reason ConfirmDialog portals). No click semantics: hover already
 * opens, and the icon is a reading aid, not an action.
 */
export function HelpTip({
  label,
  children,
  align = "right",
  className = "",
}: {
  label: string;
  children: ReactNode;
  /** Which edge of the trigger the bubble aligns to. */
  align?: "left" | "right";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const triggerRef = useRef<HTMLSpanElement>(null);
  const bubbleRef = useRef<HTMLSpanElement>(null);
  // Hover is tracked on BOTH the trigger and the bubble: after the portal the
  // bubble is not a descendant of the trigger, so a plain boolean would close
  // the bubble the moment the reader's cursor crossed onto it. The count keeps
  // it open while the cursor wanders between the two.
  const hoverCount = useRef(0);
  const enterHover = () => {
    hoverCount.current += 1;
    setOpen(true);
  };
  const leaveHover = () => {
    hoverCount.current = Math.max(0, hoverCount.current - 1);
    if (hoverCount.current === 0) setOpen(false);
  };

  // Viewport placement in fixed coordinates (Dropdown's clamp pattern, plus a
  // vertical flip): the bubble must survive sitting near any panel edge.
  const place = () => {
    const trigger = triggerRef.current;
    const bubble = bubbleRef.current;
    if (!trigger || !bubble) return;
    const margin = 8;
    const gap = 6;
    const vw = document.documentElement.clientWidth;
    const vh = document.documentElement.clientHeight;
    const rect = trigger.getBoundingClientRect();
    const w = bubble.offsetWidth;
    const h = bubble.offsetHeight;
    let left = align === "left" ? rect.left : rect.right - w;
    left = Math.max(margin, Math.min(left, vw - margin - w));
    let top = rect.bottom + gap;
    // Not enough room below: flip above the trigger, then clamp so a bubble
    // taller than the viewport still shows its head.
    if (top + h > vh - margin) top = Math.max(margin, rect.top - gap - h);
    bubble.style.left = `${left}px`;
    bubble.style.top = `${top}px`;
  };

  // Re-anchor while the panel re-flows/scrolls under an open bubble.
  useLayoutEffect(() => {
    if (!open) return;
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place);
    const observer = new ResizeObserver(place);
    if (triggerRef.current) observer.observe(triggerRef.current);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place);
      observer.disconnect();
    };
  }, [open, align]);

  return (
    <>
      <span
        ref={triggerRef}
        onMouseEnter={enterHover}
        onMouseLeave={leaveHover}
        className={`relative inline-flex shrink-0${className ? ` ${className}` : ""}`}
      >
        <button
          type="button"
          aria-label={label}
          aria-describedby={open ? id : undefined}
          aria-expanded={open}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(hoverCount.current > 0)}
          className="inline-flex size-5 items-center justify-center rounded-full border border-border/70 text-muted-foreground transition-colors duration-200 hover:border-primary/40 hover:text-foreground"
        >
          <HelpCircle className="size-3" />
        </button>
      </span>
      {open &&
        createPortal(
          <span
            ref={bubbleRef}
            id={id}
            role="tooltip"
            onMouseEnter={enterHover}
            onMouseLeave={leaveHover}
            className="fixed z-50 w-60 max-w-[calc(100vw-16px)] rounded-xl border border-border bg-card px-2.5 py-2 text-ui-caption font-normal leading-relaxed text-foreground shadow-float"
          >
            {children}
          </span>,
          document.body,
        )}
    </>
  );
}

/*
 * P2-18 shared button primitives. The settings surface used to re-declare
 * byte-identical INPUT/BTN/SAVE_BTN strings in three files (Composer had its
 * own CANVAS_BTN variant, the header its own icon-button cluster — now the
 * IconButton component) — four definitions whose
 * radius/padding/disabled-state semantics drifted every visual tweak. One
 * home now; call sites import (aliasing INPUT where their local name is kept)
 * so a family-wide change is a single edit.
 */
export const BTN_INPUT =
  "rounded-md border border-border bg-editor px-2.5 py-1.5 text-ui-body text-foreground outline-none transition-all duration-200 placeholder:text-muted-foreground/80 focus:border-primary/50 focus:shadow-focus";
/** Compact field (24px) for inline/dense rows such as table editing. Same
 * surface as BTN_INPUT but 13px text and a 24px height so it sits flush with
 * `size="sm"` icon buttons and the surrounding 13px table text — a full-size
 * field there reads as a foreign box dropped into a flat table. */
const BTN_INPUT_SM =
  "h-6 rounded-md border border-border bg-editor px-2 text-ui-label text-foreground outline-none transition-all duration-200 placeholder:text-muted-foreground/80 focus:border-primary/50 focus:shadow-focus";
/** Regular secondary button (28px). */
export const BTN =
  "press inline-flex h-7 items-center justify-center gap-1.5 rounded-md border border-border bg-editor px-2.5 text-ui-caption font-medium text-foreground transition-all duration-200 hover:border-primary/40 hover:bg-accent disabled:pointer-events-none disabled:opacity-40";
/** Compact secondary button (24px) for dense card action rows. */
export const BTN_SM =
  "press inline-flex h-6 items-center justify-center gap-1 rounded-md border border-border bg-editor px-2 text-ui-caption font-medium text-foreground transition-all duration-200 hover:border-primary/40 hover:bg-accent disabled:pointer-events-none disabled:opacity-40";
/** Regular primary button (28px). */
export const SAVE_BTN =
  "press inline-flex h-7 items-center justify-center gap-1.5 rounded-md bg-gradient-to-b from-primary to-primary/90 px-2.5 text-ui-caption font-semibold text-primary-foreground shadow-btn transition-all duration-200 hover:shadow-btn-hover hover:brightness-105 disabled:pointer-events-none disabled:opacity-40";
/** Canvas-surface chip button (composer controls, 28px): lifts like transcript
 * cards. whitespace-nowrap: a narrow panel must never squeeze a label into
 * vertical text (e.g. 智/能 stacked) — the row wraps instead (flex-wrap). */
export const CANVAS_BTN =
  "card-lift press inline-flex h-7 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-border bg-surface/80 px-2 text-ui-caption text-foreground shadow-card hover:bg-surface-2 transition-colors disabled:pointer-events-none disabled:opacity-40";
/** Canvas-surface chip button, dense 24px variant (card action rows). */
export const CANVAS_BTN_SM =
  "card-lift press inline-flex h-6 items-center justify-center gap-1 whitespace-nowrap rounded-md border border-border bg-surface/80 px-2 text-ui-caption text-foreground shadow-card hover:bg-surface-2 transition-colors disabled:pointer-events-none disabled:opacity-40";
/** Composer-family chip surface (attachments, suggestions, "+N"): card radius
 * with the canvas fill and the card shadow, so a chip reads as a small card
 * rather than a button competing with the send slot. */
export const CANVAS_CHIP =
  "press inline-flex max-w-full items-center gap-1 rounded-lg border border-border bg-surface/80 px-2 py-1 text-ui-caption text-foreground shadow-card transition-colors hover:bg-surface-2 disabled:pointer-events-none disabled:opacity-40";
/** Strong surface button (28px): occupies the composer's swapped stop slot —
 * same weight as the send button but neutral, never primary. */
export const BTN_EMPHASIS =
  "press inline-flex h-7 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-border bg-surface px-3 text-ui-caption font-semibold text-foreground shadow-btn transition-all duration-200 hover:bg-surface-2 active:brightness-95 disabled:pointer-events-none disabled:opacity-40";
export const BTN_EMPHASIS_SM =
  "press inline-flex h-6 items-center justify-center gap-1 whitespace-nowrap rounded-md border border-border bg-surface px-2.5 text-ui-caption font-semibold text-foreground shadow-btn transition-all duration-200 hover:bg-surface-2 active:brightness-95 disabled:pointer-events-none disabled:opacity-40";
/** Primary-tinted soft button (28px): the queue slot — primary colour carried
 * by border + fill at 15%, so it reads as a secondary commitment to primary. */
export const PRIMARY_SOFT =
  "press inline-flex h-7 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-primary/50 bg-primary/15 px-3 text-ui-caption font-semibold text-primary shadow-btn transition-all duration-200 hover:bg-primary/25 active:brightness-95 disabled:pointer-events-none disabled:opacity-40";
export const PRIMARY_SOFT_SM =
  "press inline-flex h-6 items-center justify-center gap-1 whitespace-nowrap rounded-md border border-primary/50 bg-primary/15 px-2 text-ui-caption font-semibold text-primary shadow-btn transition-all duration-200 hover:bg-primary/25 active:brightness-95 disabled:pointer-events-none disabled:opacity-40";
/** Warning-toned soft button (28px): the action inside a warning pill / banner
 * — the tone follows the surface it sits on, so the action never reads as an
 * unrelated grey chip on an amber notice. */
export const WARNING_SOFT =
  "press inline-flex h-7 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-warning/55 bg-warning/20 px-2.5 text-ui-caption font-semibold text-warning transition-all duration-200 hover:bg-warning/30 disabled:pointer-events-none disabled:opacity-40";
export const WARNING_SOFT_SM =
  "press inline-flex h-6 items-center justify-center gap-1 whitespace-nowrap rounded-md border border-warning/55 bg-warning/20 px-2 text-ui-caption font-semibold text-warning transition-all duration-200 hover:bg-warning/30 disabled:pointer-events-none disabled:opacity-40";
/** Destructive-toned soft button (28px): the action inside an error pill. */
export const DANGER_SOFT =
  "press inline-flex h-7 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-destructive/55 bg-destructive/20 px-2.5 text-ui-caption font-semibold text-destructive transition-all duration-200 hover:bg-destructive/30 disabled:pointer-events-none disabled:opacity-40";
export const DANGER_SOFT_SM =
  "press inline-flex h-6 items-center justify-center gap-1 whitespace-nowrap rounded-md border border-destructive/55 bg-destructive/20 px-2 text-ui-caption font-semibold text-destructive transition-all duration-200 hover:bg-destructive/30 disabled:pointer-events-none disabled:opacity-40";
/** Ghost convenience button for the secondary row (catalog / refresh): quieter
 * than BTN — caption text, no border, must not read as a peer of the primary. */
export const GHOST_BTN =
  "press inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-ui-caption text-muted-foreground transition-colors duration-200 hover:bg-accent/60 hover:text-foreground disabled:pointer-events-none disabled:opacity-40";
/** Icon scale: 14px inline controls, 16px toolbar buttons, 20px empty states. */
export const ICON_INLINE = "size-3.5";
export const ICON_TOOLBAR = "size-4";
export const ICON_DISPLAY = "size-5";

/*
 * Layout primitives for the settings surface. The five cards had drifted
 * copies of the same species — hint paragraphs in three sizes/offsets, action
 * rows in two gaps, field captions re-typed in every form. Same convergence
 * as the button family above: one home, call sites import. Components own the
 * species structure (wrap/gap/leading/typography); the stacking offset stays
 * contextual (`mt-*` or the parent `space-y` stack) so call sites never set a
 * same-property override against the base class.
 */
/** Explanatory paragraph under a list/form section. */
export function Hint({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <p className={`text-ui-label leading-relaxed text-muted-foreground/85${className ? ` ${className}` : ""}`}>
      {children}
    </p>
  );
}

/** Button row under a list or at the end of a form (wrap + 6px optical gap). */
export function ActionRow({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`flex flex-wrap items-center gap-1.5${className ? ` ${className}` : ""}`}>{children}</div>;
}

/** Action row that closes a tab section with a divider (MCP / asset toolbars). */
export function ToolbarRow({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`mt-2 flex flex-wrap items-center gap-2 border-b border-border/50 pb-3${className ? ` ${className}` : ""}`}>
      {children}
    </div>
  );
}

/** Segmented axis selector at the top of a settings section (MCP scope /
 * asset kind). One home for the two cards' tab strips so surface, padding and
 * active-state stay in lockstep; options may carry `disabled`/`title`.
 * Radio semantics: one tab stop on the selected option, Arrow/Home/End move the
 * selection (disabled options skipped), so screen readers announce which axis
 * is active instead of reading four unlabeled buttons. */
export function Segmented<T extends string>({
  ariaLabel,
  options,
  value,
  onChange,
}: {
  ariaLabel: string;
  options: Array<{ value: T; label: ReactNode; disabled?: boolean; title?: string }>;
  value: T;
  onChange: (value: T) => void;
}) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const selectable = options.filter((option) => !option.disabled).map((option) => option.value);
  const onKeyDown = rovingTabKeyDown<T>(selectable, value, onChange, (id) => refs.current[id]?.focus());
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className="flex shrink-0 items-center gap-1 rounded-lg border border-border/70 bg-surface/40 px-1 py-1"
    >
      {options.map((option) => (
        <button
          key={option.value}
          ref={(el) => {
            refs.current[option.value] = el;
          }}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          tabIndex={option.value === value ? 0 : -1}
          disabled={option.disabled}
          title={option.title}
          onKeyDown={onKeyDown}
          className={
            option.value === value
              ? "press rounded-md whitespace-nowrap bg-primary/10 px-2 py-0.5 text-ui-label font-semibold text-foreground disabled:pointer-events-none disabled:opacity-40"
              : "press rounded-md whitespace-nowrap px-2 py-0.5 text-ui-label text-muted-foreground transition-colors duration-200 hover:bg-surface-2 hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
          }
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** Field caption line (13px muted); `required` appends the red asterisk. */
export function FieldLabel({ required = false, children }: { required?: boolean; children: ReactNode }) {
  return (
    <span className="text-ui-label text-muted-foreground">
      {children}
      {required && <span className="text-destructive">*</span>}
    </span>
  );
}

/** Form field: caption + a single control. `className` adds flex/grid participation. */
export function Field({
  label,
  required = false,
  className = "",
  children,
}: {
  label: ReactNode;
  required?: boolean;
  className?: string;
  children: ReactNode;
}) {
  // The asterisk is visual only; mirror `required` onto the inner control so
  // screen readers announce the constraint (controls live in this kit file).
  const controls = required
    ? Children.map(children, (child) =>
        isValidElement<{ "aria-required"?: string }>(child)
          ? cloneElement(child, { "aria-required": "true" })
          : child,
      )
    : children;
  return (
    <label className={`flex flex-col gap-1${className ? ` ${className}` : ""}`}>
      <FieldLabel required={required}>{label}</FieldLabel>
      {controls}
    </label>
  );
}

/** Clickable file reference that opens the location in the editor. */
export function FileRef({ path, line, toolCallId }: { path: string; line?: number | null; toolCallId?: string }) {
  const send = useChat((s) => s.send);
  return (
    <button
      className="inline-flex max-w-full min-w-0 items-center gap-1 rounded-sm font-mono text-ui-caption text-info underline decoration-info/30 underline-offset-2 hover:decoration-info"
      title={path}
      onClick={(e) => {
        e.preventDefault();
        send({ type: "openLocation", path, line, toolCallId });
      }}
    >
      <FileCode2 className="size-3 shrink-0" />
      <span className="truncate">{path.split(/[\\/]/).pop()}</span>
    </button>
  );
}

/**
 * Modal destructive-action confirm, shared by every delete affordance
 * (message, session, MCP entry, profile, approval rule). Replaces the old
 * InlineConfirm two-step pill: the in-row armed state was too fiddly to hit
 * in dense rows, so arming now opens a real dialog. Rendered through a
 * portal to document.body — the settings modal's acrylic layers create
 * containing blocks that would trap a plain `fixed` descendant.
 * ModalShell semantics: 仅显式按钮关闭，遮罩 / ESC / X 都不关闭
 * (dismissible = false)——危险确认框必须由用户显式选「确认 / 取消」，避免
 * 误触遮罩或 ESC 被当成静默取消。Initial focus sits on 取消 (data-autofocus)
 * so an accidental Enter never fires the destructive action.
 */
export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  /** P1-8: multi-action variant — when set, replaces the single confirm
   * button with this action group (e.g. the rollback mode picker: files /
   * conversation / both). Cancel keeps data-autofocus so an accidental Enter
   * never fires a destructive action. */
  actions,
  /** 默认 false：确认框只通过显式按钮关闭，遮罩 / ESC / X 一律不取消。 */
  dismissible = false,
}: {
  title: string;
  message: string;
  confirmLabel?: string;
  /** Optional host-provided cancel text (rendered verbatim). Defaults to
   * 取消 so every other caller keeps its existing label. */
  cancelLabel?: string;
  onConfirm?: () => void;
  onCancel: () => void;
  actions?: {
    label: string;
    title?: string;
    disabled?: boolean;
    variant?: "default" | "primary" | "danger";
    onClick: () => void;
  }[];
  dismissible?: boolean;
}) {
  return createPortal(
    <ModalShell title={title} onClose={onCancel} ariaLabel={title} role="alertdialog" dismissible={dismissible}>
      <div className="px-4 py-3 text-ui-label leading-relaxed text-foreground/90">{message}</div>
      {/* The action row wraps instead of squeezing: a long confirm label
          (e.g. 「让智能体合并分支」) used to be clipped mid-word, which left
          the user reading 「让智能体合…」 — a truncated instruction. */}
      <div className="flex flex-wrap items-center justify-end gap-1.5 border-t border-border/60 bg-panel/50 px-3 py-2">
        <Button size="sm" variant="secondary" data-autofocus onClick={onCancel}>
          {cancelLabel ?? t("取消")}
        </Button>
        {actions
          ? actions.map((a) => (
              <Button
                key={a.label}
                size="sm"
                variant={a.variant === "primary" ? "primary-soft" : a.variant === "danger" ? "outline-danger" : "secondary"}
                title={a.title}
                disabled={a.disabled}
                onClick={a.onClick}
              >
                {a.label}
              </Button>
            ))
          : (
            <Button size="sm" variant="outline-danger" onClick={onConfirm}>
              {confirmLabel ?? t("删除")}
            </Button>
          )}
      </div>
    </ModalShell>,
    document.body,
  );
}

/**
 * Transcript image lightbox (multimodal plan A). Clicking a thumbnail in the
 * user bubble used to hand its data URL to the host, which opened VSCode's
 * image preview — the panel lost the reading context for a picture the user
 * had just pasted. This overlay keeps it in-panel: dimmed backdrop, one large
 * image, arrow-key paging across the turn's attachments.
 *
 * Portaled to document.body on purpose: the transcript sits inside `.acrylic`
 * surfaces whose `backdrop-filter` creates a containing block for `fixed`
 * descendants (and `overflow-hidden` would clip it) — a plain fixed overlay
 * would be trapped inside the bubble.
 *
 * Only `data:image/` payloads render. A transcript string must never become a
 * live remote `<img src>`: that would make the webview fetch arbitrary URLs
 * from model output.
 */
export function ImageLightbox({
  open,
  images,
  index,
  onIndexChange,
  onClose,
  ariaLabel,
  onOpenExternal,
}: {
  open: boolean;
  images: string[];
  index: number;
  onIndexChange?: (next: number) => void;
  onClose: () => void;
  ariaLabel: string;
  /** Secondary entry: hand the current data URL back to the host (VSCode image preview). */
  onOpenExternal?: (src: string) => void;
}) {
  // Filter BEFORE indexing: a non-data URL is dropped entirely rather than
  // rendered as a remote fetch.
  const safe = useMemo(() => images.filter((src) => src.startsWith("data:image/")), [images]);
  const [active, setActiveState] = useState(index);
  const [failed, setFailed] = useState<Record<number, boolean>>({});
  const dialogRef = useRef<HTMLDivElement>(null);
  // Latest values for the mount-only document key handler: re-registering the
  // listener on every `active` change would re-capture the focus-restore target
  // (the trigger) and hand focus back to the wrong element.
  const live = useRef({ active, count: safe.length, onIndexChange, onClose });
  live.current = { active, count: safe.length, onIndexChange, onClose };

  const setActive = (next: number) => {
    setActiveState(next);
    live.current.onIndexChange?.(next);
  };

  // Re-sync when the caller opens a different thumbnail (or the source list
  // changes while the lightbox stays open).
  useEffect(() => {
    if (!open) return;
    setActiveState(Math.max(0, Math.min(index, Math.max(0, safe.length - 1))));
    setFailed({});
  }, [open, index, safe.length]);

  useEffect(() => {
    if (!open) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.isComposing) return;
      const s = live.current;
      if (e.key === "Escape") {
        e.preventDefault();
        // Swallow ESC so the window-level "Esc stops generation" shortcut
        // never fires behind the overlay.
        e.stopPropagation();
        s.onClose();
        return;
      }
      if (s.count < 2) return;
      const delta = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
      if (!delta) return;
      e.preventDefault();
      setActive((s.active + delta + s.count) % s.count);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      prevFocus?.focus?.();
    };
  }, [open]);

  if (!open || safe.length === 0) return null;

  const current = Math.min(active, safe.length - 1);
  const src = safe[current]!;
  const go = (delta: number) => setActive((current + delta + safe.length) % safe.length);

  return createPortal(
    <div
      ref={dialogRef}
      className="image-lightbox"
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      tabIndex={-1}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="image-lightbox-panel">
        <div className="flex shrink-0 items-center gap-2">
          <span className="text-ui-caption text-muted-foreground">
            {safe.length > 1 ? t("第 {0} / {1} 张", current + 1, safe.length) : t("附件图片")}
          </span>
          <IconButton
            className="ml-auto"
            icon={<X className={ICON_INLINE} />}
            label={t("关闭")}
            size="sm"
            onClick={onClose}
          />
        </div>
        <div className="relative flex min-h-0 flex-1 items-center justify-center">
          {failed[current] ? (
            <span className="flex flex-col items-center gap-2 text-ui-label text-muted-foreground">
              <ImageOff className={ICON_DISPLAY} />
              {t("图片加载失败")}
            </span>
          ) : (
            <img
              className="image-lightbox-img"
              src={src}
              alt={t("附件图片 {0}", current + 1)}
              onError={() => setFailed((prev) => ({ ...prev, [current]: true }))}
            />
          )}
          {safe.length > 1 && (
            <>
              <IconButton
                className="image-lightbox-nav left-0"
                icon={<ChevronLeft className={ICON_INLINE} />}
                label={t("上一张")}
                size="sm"
                onClick={() => go(-1)}
              />
              <IconButton
                className="image-lightbox-nav right-0"
                icon={<ChevronRight className={ICON_INLINE} />}
                label={t("下一张")}
                size="sm"
                onClick={() => go(1)}
              />
            </>
          )}
        </div>
        {onOpenExternal && (
          <div className="flex shrink-0 justify-end">
            <Button
              size="sm"
              variant="secondary"
              icon={<ExternalLink className={ICON_INLINE} />}
              onClick={() => onOpenExternal(src)}
            >
              {t("在 VSCode 中打开")}
            </Button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

/** Trigger-to-menu gap and the minimum breathing room kept from the viewport
 * edges by the portal clamp (same 8px margin the old absolute clamp used). */
const MENU_VIEWPORT_MARGIN = 8;
const MENU_TRIGGER_GAP = 4;
/** Readable width cap for content-sized menus (28rem): long option
 * descriptions wrap at this width instead of stretching the menu to their
 * full single-line extent, and narrow viewports clamp below it. */
const MENU_CONTENT_MAX_WIDTH = 448;
/** Cap share of the viewport a content-sized menu may occupy before it
 * scrolls internally (max-h-[60vh] equivalent, computed against the space
 * actually available above/below the trigger). */
const MENU_MAX_HEIGHT_RATIO = 0.6;

type MenuBox = {
  left: number;
  top: number;
  minWidth?: number;
  maxWidth?: number;
  maxHeight?: number;
  width?: "max-content";
};

function sameMenuBox(a: MenuBox, b: MenuBox): boolean {
  return (
    a.left === b.left &&
    a.top === b.top &&
    a.minWidth === b.minWidth &&
    a.maxWidth === b.maxWidth &&
    a.maxHeight === b.maxHeight &&
    a.width === b.width
  );
}

/**
 * Minimal popover menu: trigger + content render props, closes on outside
 * click / Escape. Opens upward for composer dropdowns, downward in the header.
 *
 * The menu is PORTALED to `document.body` and positioned with `fixed`
 * coordinates measured from the trigger. It used to be an `absolute` child of
 * the trigger wrapper: settings cards are `overflow-hidden` (SettingsGroup /
 * SettingsDisclosure) and the settings body scrolls (`overflow-y-auto`), so
 * any menu taller than the remaining card space was clipped and unreachable
 * (QQ「执行策略」的「受信任」项被卡片底边切掉). Fixed positioning from body is
 * also immune to ancestor `backdrop-filter` containing blocks.
 *
 * `menuWidth` chooses the width policy:
 * - "none" (default): width stays with `menuClass` (header/composer menus
 *   carry explicit widths).
 * - "content": `max-content` growth capped at 28rem / viewport, never narrower
 *   than the trigger. Select value pickers use this so long option
 *   descriptions read as sentences instead of a vertical character column.
 */
export function Dropdown({
  trigger,
  direction = "down",
  align = "left",
  menuClass = "",
  /** Classes for the shell div — needed when a trigger uses flex-1/truncate:
   * the wrapper is the flex item, so without min-w-0 it ignores the trigger's
   * shrink chain and long content stretches the whole parent row. */
  wrapperClass = "",
  menuWidth = "none",
  /** Open-state change notification (true = opening). Lets callers refresh
   * data at open time (auth profile list, live model list). */
  onOpenChange,
  /** Hard gate: while true the click proxy ignores all clicks. The trigger
   * button's own `disabled` + `pointer-events-none` is NOT enough — with
   * pointer-events suppressed the click falls through to this proxy div,
   * which still toggles the menu (seen as "dropdowns open while streaming"). */
  disabled = false,
  children,
}: {
  trigger: (open: boolean) => ReactNode;
  direction?: "down" | "up";
  align?: "left" | "right";
  menuClass?: string;
  wrapperClass?: string;
  menuWidth?: "none" | "content";
  onOpenChange?: (open: boolean) => void;
  disabled?: boolean;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [menuBox, setMenuBox] = useState<MenuBox | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const focusTrigger = () => {
    ref.current?.querySelector<HTMLButtonElement>("button")?.focus();
  };

  /** Close + notify. Every close path (trigger toggle, selection via the
   * `close` render arg, outside click, Escape) must fire onOpenChange(false) —
   * callers reset per-open state there (e.g. the model search query); only
   * notifying on the trigger-toggle path left stale query/filter on reopen.
   * `restoreFocus` is used by the keyboard/selection paths: the portaled menu
   * is unmounted on close, so focus would otherwise drop to <body>. */
  const closeAndNotify = (restoreFocus = false) => {
    setOpen(false);
    setMenuBox(null);
    onOpenChange?.(false);
    if (restoreFocus) focusTrigger();
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      // The menu lives in a body portal, so it is no longer inside `ref`.
      if (ref.current?.contains(target) || menuRef.current?.contains(target)) return;
      closeAndNotify();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // ESC 只关下拉：捕获阶段拦下事件，防止冒泡到 window 的「ESC 停止生成」
      // 以及 ModalShell 的 document 监听把整个弹窗一起关掉。
      e.stopPropagation();
      closeAndNotify(true);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey, true);
    };
    // closeAndNotify closes over onOpenChange, which callers may pass inline;
    // the listeners are only active while open, so re-registering on toggles
    // keeps the closure current.
  }, [open, onOpenChange]);

  // --- keyboard navigation (ARIA menu pattern) ---
  // ArrowUp/Down move between items, Home/End jump to ends, typing does
  // type-ahead. Skipped entirely while focus is in a search input (the model
  // dropdown owns its own input-driven navigation) so we never steal focus.
  const typeahead = useRef<{ str: string; timer: number | null }>({ str: "", timer: null });

  function getMenuItems(): HTMLElement[] {
    if (!menuRef.current) return [];
    return Array.from(
      menuRef.current.querySelectorAll<HTMLElement>(
        '[role="menuitem"]:not([data-variant="danger"]), [role="menuitemradio"]:not([data-variant="danger"]), [role="menuitemcheckbox"]:not([data-variant="danger"]), button.menu-item',
      ),
    ).filter((el) => !el.hasAttribute("disabled") && el.offsetParent !== null);
  }

  function focusMenuItem(items: HTMLElement[], idx: number): void {
    if (items.length === 0) return;
    const i = ((idx % items.length) + items.length) % items.length;
    const el = items[i];
    el?.focus();
    el?.scrollIntoView({ block: "nearest" });
  }

  useEffect(() => {
    if (!open) return;
    // Don't yank focus into the menu if it owns a search input.
    if (menuRef.current?.querySelector("input, textarea")) return;
    // Value pickers (menuitemradio) start on the active choice — same anchor as
    // the model menu's highlight; plain action menus still start at the top.
    const items = getMenuItems();
    const checked = menuRef.current?.querySelector('[aria-checked="true"]') as HTMLElement | null;
    focusMenuItem(items, checked && items.includes(checked) ? items.indexOf(checked) : 0);
  }, [open]);

  // Fixed-position placement for the body portal. The first pass renders the
  // menu hidden (visibility) so it can be measured; the layout effect then
  // publishes real coordinates before paint. `fixed` + body portal keeps the
  // menu outside every clipping/backdrop-filter containing block; the clamp
  // still keeps right-aligned menus inside a narrow panel (old absolute clamp
  // shifted thinking-level menus left of x=0).
  useLayoutEffect(() => {
    if (!open) {
      setMenuBox(null);
      return;
    }
    const anchor = ref.current;
    if (!anchor) return;
    const contentSized = menuWidth === "content";
    const place = () => {
      const menu = menuRef.current;
      const rect = anchor.getBoundingClientRect();
      const viewportW = document.documentElement.clientWidth || window.innerWidth;
      const viewportH = document.documentElement.clientHeight || window.innerHeight;
      if (rect.bottom < 0 || rect.top > viewportH) {
        // The trigger scrolled out of the viewport — no anchor, no menu.
        closeAndNotify();
        return;
      }
      const maxWidth = contentSized
        ? Math.min(MENU_CONTENT_MAX_WIDTH, Math.max(160, viewportW - MENU_VIEWPORT_MARGIN * 2))
        : undefined;
      const measuredWidth =
        menu && menu.offsetWidth > 0
          ? menu.offsetWidth
          : Math.min(rect.width || maxWidth || 0, maxWidth ?? Number.POSITIVE_INFINITY);
      const measuredHeight = menu?.offsetHeight ?? 0;
      const spaceBelow = viewportH - rect.bottom - MENU_TRIGGER_GAP - MENU_VIEWPORT_MARGIN;
      const spaceAbove = rect.top - MENU_TRIGGER_GAP - MENU_VIEWPORT_MARGIN;
      const needed = measuredHeight > 0 ? measuredHeight : 120;
      const preferUp = direction === "up";
      // Keep the requested side unless it cannot fit the menu AND the other
      // side has more room (short menus never flip on a near-full viewport).
      const flip = preferUp
        ? spaceAbove < Math.min(needed, 160) && spaceBelow > spaceAbove
        : spaceBelow < Math.min(needed, 160) && spaceAbove > spaceBelow;
      const placeUp = preferUp !== flip;
      const space = placeUp ? spaceAbove : spaceBelow;
      let left = align === "right" ? rect.right - measuredWidth : rect.left;
      left = Math.max(
        MENU_VIEWPORT_MARGIN,
        Math.min(left, viewportW - MENU_VIEWPORT_MARGIN - measuredWidth),
      );
      const top = placeUp
        ? Math.max(MENU_VIEWPORT_MARGIN, rect.top - MENU_TRIGGER_GAP - measuredHeight)
        : rect.bottom + MENU_TRIGGER_GAP;
      const next: MenuBox = {
        left: Math.round(left),
        top: Math.round(top),
        ...(menuWidth === "none" ? {} : { minWidth: Math.round(rect.width) }),
        ...(maxWidth !== undefined ? { maxWidth: Math.round(maxWidth) } : {}),
        ...(contentSized
          ? {
              maxHeight: Math.max(96, Math.round(Math.min(viewportH * MENU_MAX_HEIGHT_RATIO, space))),
              width: "max-content" as const,
            }
          : {}),
      };
      setMenuBox((prev) => (prev && sameMenuBox(prev, next) ? prev : next));
    };
    place();
    window.addEventListener("resize", place);
    // Capture so every scrollable ancestor (settings body) re-places the menu,
    // not only window scroll.
    document.addEventListener("scroll", place, true);
    const observer = new ResizeObserver(place);
    if (menuRef.current) observer.observe(menuRef.current);
    return () => {
      window.removeEventListener("resize", place);
      document.removeEventListener("scroll", place, true);
      observer.disconnect();
    };
  }, [open, align, direction, menuWidth]);

  function onMenuKeyDown(e: ReactKeyboardEvent<HTMLDivElement>): void {
    if (e.key === "Tab") {
      // Portaled menu: close and hand focus back to the trigger instead of
      // letting it escape to <body> (ModalShell's Tab trap would otherwise
      // pull it to the dialog's first control).
      e.preventDefault();
      closeAndNotify(true);
      return;
    }
    const ae = document.activeElement as HTMLElement | null;
    if (ae && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA")) return;
    const items = getMenuItems();
    if (items.length === 0) return;
    const idx = ae ? items.indexOf(ae) : -1;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      focusMenuItem(items, idx < 0 ? 0 : idx + 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      focusMenuItem(items, idx < 0 ? items.length - 1 : idx - 1);
    } else if (e.key === "Home") {
      e.preventDefault();
      focusMenuItem(items, 0);
    } else if (e.key === "End") {
      e.preventDefault();
      focusMenuItem(items, items.length - 1);
    } else if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
      // type-ahead: jump to the first item whose visible text starts with the
      // typed prefix; resets after 500ms of inactivity.
      e.preventDefault();
      const ta = typeahead.current;
      ta.str += e.key.toLowerCase();
      if (ta.timer) window.clearTimeout(ta.timer);
      ta.timer = window.setTimeout(() => {
        ta.str = "";
      }, 500);
      const match = items.find((it) => (it.textContent ?? "").trim().toLowerCase().startsWith(ta.str));
      match?.focus();
    }
    // Enter/Space/Escape: let the focused button's own handler (or the
    // document-level Escape closer) take over.
  }

  const contentSized = menuWidth === "content";
  const menuStyle: CSSProperties = menuBox
    ? {
        position: "fixed",
        left: menuBox.left,
        top: menuBox.top,
        minWidth: menuBox.minWidth,
        maxWidth: menuBox.maxWidth,
        maxHeight: menuBox.maxHeight,
        width: menuBox.width,
      }
    : {
        // Hidden measuring pass: `visibility` (not display) keeps layout so the
        // layout effect can read offsetWidth/offsetHeight and place before paint.
        position: "fixed",
        left: 0,
        top: 0,
        visibility: "hidden",
        width: contentSized ? "max-content" : undefined,
        maxWidth: contentSized
          ? `min(${MENU_CONTENT_MAX_WIDTH}px, calc(100vw - ${MENU_VIEWPORT_MARGIN * 2}px))`
          : undefined,
        maxHeight: contentSized ? "60vh" : undefined,
      };

  return (
    <div className={`relative${wrapperClass ? ` ${wrapperClass}` : ""}`} ref={ref}>
      {/* P1-10: this is a plain click proxy, NOT a button — the trigger
          render prop already renders a real <button>; a role="button" here
          would nest interactive elements (ARIA violation, doubled screen-
          reader announcement). The proxy must stay: with the inner button
          disabled (pointer-events-none) clicks fall through to this div, and
          the disabled gate below is what keeps dropdowns closed mid-turn.
          menu semantics (aria-haspopup/aria-expanded) live on the caller's
          real button. The proxy must constrain its child the same way the
          wrapper does: as a plain block it lets a long trigger label stretch
          the button far beyond the wrapper width (flex-1 inside is inert). */}
      <div
        className={wrapperClass.includes("flex-1") ? "flex min-w-0" : ""}
        onClick={(e) => {
          if (disabled) return;
          // Discrete toggle (not inside the setState updater): React StrictMode
          // may invoke updaters twice, which would double-fire onOpenChange.
          const next = !open;
          if (next) setMenuBox(null);
          setOpen(next);
          onOpenChange?.(next);
        }}
      >
        {trigger(open)}
      </div>
      {open &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            data-dropdown-menu=""
            onKeyDown={onMenuKeyDown}
            style={menuStyle}
            className={`z-50 overflow-y-auto overflow-x-hidden rounded-xl border border-border acrylic-pop shadow-float dropdown-in${menuClass ? ` ${menuClass}` : ""}`}
          >
            {children(closeAndNotify)}
          </div>,
          document.body,
        )}
    </div>
  );
}

/**
 * One grouped settings card: header + divided rows. Replaces the old
 * per-row card wall so long tabs stay scannable.
 */
export function SettingsGroup({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-lg border border-border bg-surface/60 shadow-card">
      {/* 标题与提示上下排版：标题独占一行，提示另起一行左对齐。旧的
          `ml-auto + truncate` 把两者挤在同一行，窄屏时标题被压成两行、
          提示还被截断（2026-11 用户实测）。 */}
      <div className="flex flex-col gap-1 border-b border-border/60 bg-surface/40 px-4 py-3">
        <h3 className="text-ui-caption font-semibold uppercase tracking-[0.08em] text-muted-foreground">{title}</h3>
        {hint && <span className="text-ui-caption text-muted-foreground/75">{hint}</span>}
      </div>
      <div className="divide-y divide-border/50">{children}</div>
    </section>
  );
}

/**
 * One label/control row inside a SettingsGroup. Single home for the setting
 * row rhythm (`px-4 py-4`, a shrinking label column, 600px two-column switch)
 * so MCP / QQ / modal pages stop re-declaring their own drifted copy.
 *
 * `description` is the short "what this changes" line; long caveats go in
 * `detail`, surfaced as an ⓘ tooltip. `wide` lets the control fill the row on
 * narrow viewports, `stacked` puts the label above a repeated-control body
 * (arg / env / header lists), and `action` is a trailing slot for the list's
 * 添加 button.
 */
export function SettingsRow({
  label,
  description,
  detail,
  required = false,
  wide = false,
  stacked = false,
  action,
  className = "",
  children,
}: {
  label: string;
  description?: string;
  detail?: string;
  required?: boolean;
  wide?: boolean;
  stacked?: boolean;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={`flex min-w-0 px-4 py-4 ${
        stacked ? "flex-col gap-2" : "flex-col gap-3 @min-[600px]:flex-row @min-[600px]:items-start @min-[600px]:gap-5"
      }${className ? ` ${className}` : ""}`}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="text-ui-body font-medium leading-snug text-foreground">{label}</span>
          {required && <span className="text-destructive" aria-hidden="true">*</span>}
          {detail && (
            <HelpTip label={t("详细说明")} align="left">
              {detail}
            </HelpTip>
          )}
        </div>
        {description && <Hint className="mt-1">{description}</Hint>}
      </div>
      <div className={wide ? "flex min-w-0 w-full shrink-0 flex-col gap-2 @min-[600px]:w-auto" : "flex min-w-0 shrink-0 items-center gap-2"}>
        {children}
        {action}
      </div>
    </div>
  );
}

/**
 * Collapsible SettingsGroup for advanced, rarely-touched fields. Keeping
 * these closed by default is what stops a tab from reading as a dense wall of
 * inputs; the summary keeps the same header rhythm as SettingsGroup.
 *
 * Controlled disclosure (aria-expanded + a toggle button) instead of
 * <details>: the header may carry primary actions (e.g. 「生成项目知识」) and
 * interactive elements inside a <summary> are an accessibility violation.
 * The body stays mounted (just hidden) so form drafts survive a collapse.
 */
export function SettingsDisclosure({
  title,
  hint,
  header,
  children,
  defaultOpen = false,
  open: controlledOpen,
  onToggle,
}: {
  title: string;
  hint?: string;
  /** Primary action(s) rendered in the header row (block header). */
  header?: ReactNode;
  children: ReactNode;
  /** Open on first render (used for blocks that hold the primary action). */
  defaultOpen?: boolean;
  /**
   * Controlled open state. Pass `open` together with `onToggle` when the block
   * has to expand for a reason other than the header click (e.g. a job whose
   * progress and errors render inside the body). Omitting both keeps the block
   * self-managed, so every existing call site behaves exactly as before.
   */
  open?: boolean;
  onToggle?: () => void;
}) {
  const [selfOpen, setSelfOpen] = useState(defaultOpen);
  const controlled = controlledOpen !== undefined;
  const open = controlled ? controlledOpen : selfOpen;
  const bodyId = useId();
  return (
    <section className="overflow-hidden rounded-lg border border-border bg-surface/60 shadow-card">
      <div className="flex items-center gap-2 bg-surface/40 px-4 py-3">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => (controlled ? onToggle?.() : setSelfOpen((v) => !v))}
          className="press flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          <ChevronRight
            className={`size-3.5 shrink-0 text-muted-foreground transition-transform duration-200 ${open ? "rotate-90" : ""}`}
          />
          <h3 className="truncate text-ui-caption font-semibold uppercase tracking-[0.08em] text-muted-foreground">
            {title}
          </h3>
        </button>
        {hint && <span className="shrink-0 truncate text-ui-caption text-muted-foreground/75">{hint}</span>}
        {header && <div className="flex shrink-0 flex-wrap items-center gap-1.5">{header}</div>}
      </div>
      <div
        id={bodyId}
        className={open ? "divide-y divide-border/50 border-t border-border/60" : "hidden"}
      >
        {children}
      </div>
    </section>
  );
}

/* ============================================================================
 * Control kit — the project's interface language for interactive controls.
 *
 * One home for every control species (button / field / switch / checkbox /
 * radio / toggle chip / slider / tab / floating capsule / toast). Call sites
 * import these instead of re-typing class strings: the drift that this kit
 * removes is visual (radius, height, disabled state, focus ring) and semantic
 * (role, aria, keyboard path, commit timing), both of which used to be
 * re-invented per card.
 *
 * Design-language contract (enforced by test/ui-kit-guard.test.ts):
 * - Radius: control 6 (`rounded-md`), overlay 12 (`rounded-xl`), capsule
 *   `rounded-full`; nested corners step down one level.
 * - Type: the five semantic sizes only (`text-ui-*`); never `text-[Npx]`.
 * - Height: 28px (regular / toolbar) and 24px (dense card rows); icon buttons
 *   28×28 and 24×24.
 * - Colour: oklch tokens only — selected = `primary/10–18`, danger =
 *   `destructive/10–15`, muted text = `muted-foreground`. Never a literal.
 * - Focus: the global `:focus-visible` ring (`--shadow-focus`); small fields
 *   inside a wrapper use the inset `--shadow-focus-soft` instead.
 * - Disabled: `pointer-events-none + opacity-40`, everywhere, no exceptions.
 * - Motion: `.press` feedback, `--ease-out-expo` settle, `stream-in` /
 *   `dropdown-in` entrances.
 * - Icons: `ICON_INLINE` / `ICON_TOOLBAR` / `ICON_DISPLAY`, laid out with
 *   flex gap (no manual margins).
 * - Copy: `t()` from i18n; `aria-label` and `title` carry the same wording.
 * ========================================================================== */

/** Primary button, dense 24px variant (card action rows). */
export const SAVE_BTN_SM =
  "press inline-flex h-6 items-center justify-center gap-1 rounded-md bg-gradient-to-b from-primary to-primary/90 px-2.5 text-ui-caption font-semibold text-primary-foreground shadow-btn transition-all duration-200 hover:shadow-btn-hover hover:brightness-105 disabled:pointer-events-none disabled:opacity-40";
/** Destructive button (regular 28px / dense 24px). */
export const BTN_DANGER =
  "press inline-flex h-7 items-center justify-center gap-1.5 rounded-md border border-destructive/50 bg-destructive/10 px-2.5 text-ui-caption font-semibold text-destructive transition-all duration-200 hover:bg-destructive/20 disabled:pointer-events-none disabled:opacity-40";
export const BTN_DANGER_SM =
  "press inline-flex h-6 items-center justify-center gap-1 rounded-md border border-destructive/50 bg-destructive/10 px-2.5 text-ui-caption font-semibold text-destructive transition-all duration-200 hover:bg-destructive/20 disabled:pointer-events-none disabled:opacity-40";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "ghost"
  | "danger"
  | "canvas"
  /** Composer send-slot pair: the stop slot stays neutral but carries the same
   * optical weight as the send button; the queue slot is a primary commitment
   * at 15% fill instead of a second gradient. */
  | "emphasis"
  | "primary-soft"
  /** Outline variants for pending-card action rows: the semantic colour is
   * carried by border + text, the fill only appears on hover, so a card never
   * reads as three shouting buttons. */
  | "outline-primary"
  | "outline-danger"
  /** Tone-following soft variants: an action that sits inside a warning or
   * error surface wears that surface's tone instead of the neutral grey. */
  | "warning-soft"
  | "danger-soft";
/** `md` = 28px (regular / toolbar), `sm` = 24px (dense card action rows). */
export type ButtonSize = "md" | "sm";

const OUTLINE_PRIMARY =
  "press inline-flex h-7 items-center justify-center gap-1.5 rounded-md border border-primary/40 px-2.5 text-ui-caption font-medium text-primary transition-all duration-200 hover:bg-primary/10 disabled:pointer-events-none disabled:opacity-40";
const OUTLINE_PRIMARY_SM =
  "press inline-flex h-6 items-center justify-center gap-1 rounded-md border border-primary/40 px-2.5 text-ui-caption font-medium text-primary transition-all duration-200 hover:bg-primary/10 disabled:pointer-events-none disabled:opacity-40";
const OUTLINE_DANGER =
  "press inline-flex h-7 items-center justify-center gap-1.5 rounded-md border border-destructive/40 px-2.5 text-ui-caption font-medium text-destructive transition-all duration-200 hover:bg-destructive/10 disabled:pointer-events-none disabled:opacity-40";
const OUTLINE_DANGER_SM =
  "press inline-flex h-6 items-center justify-center gap-1 rounded-md border border-destructive/40 px-2.5 text-ui-caption font-medium text-destructive transition-all duration-200 hover:bg-destructive/10 disabled:pointer-events-none disabled:opacity-40";

const BUTTON_CLASSES: Record<ButtonVariant, { md: string; sm: string }> = {
  primary: { md: SAVE_BTN, sm: SAVE_BTN_SM },
  secondary: { md: BTN, sm: BTN_SM },
  danger: { md: BTN_DANGER, sm: BTN_DANGER_SM },
  ghost: { md: GHOST_BTN, sm: GHOST_BTN },
  canvas: { md: CANVAS_BTN, sm: CANVAS_BTN_SM },
  emphasis: { md: BTN_EMPHASIS, sm: BTN_EMPHASIS_SM },
  "primary-soft": { md: PRIMARY_SOFT, sm: PRIMARY_SOFT_SM },
  "outline-primary": { md: OUTLINE_PRIMARY, sm: OUTLINE_PRIMARY_SM },
  "outline-danger": { md: OUTLINE_DANGER, sm: OUTLINE_DANGER_SM },
  "warning-soft": { md: WARNING_SOFT, sm: WARNING_SOFT_SM },
  "danger-soft": { md: DANGER_SOFT, sm: DANGER_SOFT_SM },
};

/**
 * The one button primitive. `icon` renders before the label with the shared
 * optical gap; omit `children` for an icon-only button (then `aria-label` is
 * mandatory — use IconButton). Every state (disabled, press, focus ring) is
 * owned here so a family-wide change is a single edit.
 */
export function Button({
  variant = "secondary",
  size = "md",
  icon,
  className = "",
  children,
  ref,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  ref?: Ref<HTMLButtonElement>;
}) {
  const base = BUTTON_CLASSES[variant][size];
  return (
    <button type="button" ref={ref} className={`${base}${className ? ` ${className}` : ""}`} {...rest}>
      {icon}
      {children}
    </button>
  );
}

/** Icon-only button: 28×28 (header cluster) or 24×24 (dense card rows). */
export function IconButton({
  icon,
  label,
  size = "md",
  tone = "default",
  hoverSurface = "self",
  className = "",
  ref,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: ReactNode;
  /** Accessible name; also used as the hover tooltip. */
  label: string;
  size?: "md" | "sm";
  tone?: "default" | "danger" | "primary";
  /**
   * Which element paints the hover tint.
   * - `"self"` (default): the icon button paints its own tint.
   * - `"row"`: defer to the row that contains it — a row-level action must not
   *   add a third tint inside an already row-highlighted surface. The tone's
   *   text-colour response is kept.
   */
  hoverSurface?: "self" | "row";
  ref?: Ref<HTMLButtonElement>;
}) {
  const rowSurface = hoverSurface === "row";
  const toneClass =
    tone === "danger"
      ? `${rowSurface ? "" : "hover:bg-destructive/10 "}hover:text-destructive`
      : tone === "primary"
        ? `text-primary${rowSurface ? "" : " hover:bg-accent/60"}`
        : rowSurface
          ? "hover:text-foreground"
          : "hover:bg-surface hover:text-foreground";
  return (
    <button
      type="button"
      ref={ref}
      aria-label={label}
      title={label}
      className={`inline-flex shrink-0 items-center justify-center rounded-md text-muted-foreground transition-all duration-200 active:scale-95 disabled:pointer-events-none disabled:opacity-40 ${
        size === "sm" ? "size-6" : "size-7"
      } ${toneClass}${className ? ` ${className}` : ""}`}
      {...rest}
    >
      {icon}
    </button>
  );
}

/**
 * Disclosure trigger (expand / collapse).
 *
 * The board has three of them: the board's own header switch, the folded
 * group of finished children, and each child row. They all need the same
 * thing — a focusable single-line button carrying `aria-expanded` and an
 * arbitrary content slot.
 *
 * The kit's `Button` cannot serve them: it is a fixed-height, centred
 * species (28/24px) and these rows are elastic (status + title + elapsed +
 * chevron, where the title truncates). So the trigger gets its own
 * primitive here and no component hand-rolls a `<button>` for it.
 */
export function DisclosureButton({
  expanded,
  children,
  className = "",
  hoverSurface = "self",
  ...rest
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-expanded"> & {
  expanded: boolean;
  children: ReactNode;
  /**
   * Which element paints the hover tint.
   * - `"self"` (default): the button is its own hover surface — used by the
   *   board header switch and the folded finished-children group.
   * - `"row"`: the surrounding row owns the single hover surface (child rows).
   *   The button must not paint its own narrower tint on top of it — that
   *   reads as two stacked highlight bars of different width and depth.
   */
  hoverSurface?: "self" | "row";
}) {
  const hover = hoverSurface === "row" ? "" : " hover:bg-accent/60";
  return (
    <button
      type="button"
      aria-expanded={expanded}
      className={`press flex items-center gap-1.5 text-left text-ui-label font-medium text-foreground transition-colors duration-200${hover} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

/* --- fields -----------------------------------------------------------------
 * Two species, named by their commit timing:
 * - `*Input` / `TextArea`: live controlled (form drafts the user edits before
 *   an explicit save).
 * - `Commit*`: local draft, committed on blur / Enter, normalised before the
 *   host write. The draft survives an external echo while focused (a host
 *   round-trip must not overwrite what the user is typing), and the committed
 *   text is always shown normalised so the field never displays a value that
 *   was silently dropped.
 * Enter commits and is IME-safe: a composition-confirming Enter must not act.
 * -------------------------------------------------------------------------- */

function isImeEnter(e: ReactKeyboardEvent<HTMLInputElement | HTMLTextAreaElement>): boolean {
  return e.nativeEvent.isComposing || e.keyCode === 229;
}

function useCommitDraft(
  value: string,
  normalize: (v: string) => string,
  onCommit: (v: string) => void,
) {
  const [draft, setDraft] = useState(() => normalize(value));
  const focused = useRef(false);
  const last = useRef(value);
  useEffect(() => {
    if (last.current === value) return;
    last.current = value;
    if (!focused.current) setDraft(normalize(value));
  }, [value, normalize]);
  const commit = () => {
    const next = normalize(draft);
    setDraft(next);
    if (next !== value) onCommit(next);
  };
  return {
    draft,
    setDraft,
    commit,
    onFocus: () => {
      focused.current = true;
    },
    onBlur: () => {
      focused.current = false;
      commit();
    },
    onKeyDown: (e: ReactKeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      if (e.key !== "Enter" || isImeEnter(e)) return;
      e.preventDefault();
      e.currentTarget.blur();
    },
  };
}

/** Live text field (form draft). `mono` for paths/URLs/JSON-ish values.
 * `revealable` moves the password reveal off Chromium's built-in toggle (which
 * CSS cannot restyle) onto the kit's icon button. */
export function TextInput({
  mono = false,
  invalid = false,
  revealable = false,
  dense = false,
  className = "",
  ref,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & {
  mono?: boolean;
  invalid?: boolean;
  /** Kit reveal toggle for credential fields (call site supplies `type`). */
  revealable?: boolean;
  /** Compact 24px / 13px field for inline or dense rows (default: 28px form field). */
  dense?: boolean;
  ref?: Ref<HTMLInputElement>;
}) {
  const [shown, setShown] = useState(false);
  const field = (
    <input
      ref={ref}
      spellCheck={false}
      aria-invalid={invalid || undefined}
      {...rest}
      type={revealable && shown ? "text" : (rest.type ?? "text")}
      // `w-full` only in the revealable branch: there the input is wrapped in
      // a plain div, so it is no longer a flex item of the surrounding Field
      // and would collapse to the browser's intrinsic `size=20` width
      // (≈190px) — clipping long placeholders and detaching the absolute
      // eye toggle. Non-revealable inputs stay flex items and keep their
      // call-site width semantics (`min-w-0 flex-1`, `w-full`, …).
      className={`${dense ? BTN_INPUT_SM : BTN_INPUT}${mono ? " font-mono" : ""}${
        invalid ? " border-destructive/60" : ""
      }${revealable ? " w-full pr-8" : ""}${className ? ` ${className}` : ""}`}
    />
  );
  if (!revealable) return field;
  return (
    <div className="relative w-full">
      {field}
      <IconButton
        icon={shown ? <EyeOff className={ICON_INLINE} /> : <Eye className={ICON_INLINE} />}
        label={shown ? t("隐藏密码") : t("显示密码")}
        size="sm"
        className="absolute right-0.5 top-1/2 -translate-y-1/2"
        onClick={() => setShown((current) => !current)}
      />
    </div>
  );
}

/** Text field with blur/Enter commit (settings rows writing host settings). */
export function CommitTextInput({
  value,
  onCommit,
  normalize = (v) => v.trim(),
  mono = false,
  label,
  className = "",
  ...rest
}: Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> & {
  value: string;
  onCommit: (value: string) => void;
  normalize?: (v: string) => string;
  mono?: boolean;
  /** Accessible name (rows usually have a visible label already). */
  label: string;
}) {
  const field = useCommitDraft(value, normalize, onCommit);
  return (
    <input
      type="text"
      spellCheck={false}
      aria-label={label}
      value={field.draft}
      className={`${BTN_INPUT}${mono ? " font-mono" : ""}${className ? ` ${className}` : ""}`}
      onFocus={field.onFocus}
      onBlur={field.onBlur}
      onChange={(e) => field.setDraft(e.target.value)}
      onKeyDown={field.onKeyDown}
      {...rest}
    />
  );
}

/** Numeric field with blur/Enter commit; out-of-range input is clamped,
 * non-numeric input reverts to the stored value (never a silent 0). */
export function CommitNumberInput({
  value,
  min,
  max,
  step = 1,
  unit,
  label,
  className = "",
  onCommit,
}: {
  value: number;
  min: number;
  max?: number;
  step?: number;
  unit?: string;
  label: string;
  className?: string;
  onCommit: (value: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));
  const focused = useRef(false);
  const last = useRef(value);
  useEffect(() => {
    if (last.current === value) return;
    last.current = value;
    if (!focused.current) setDraft(String(value));
  }, [value]);
  const commit = () => {
    const parsed = Number(draft);
    if (!Number.isFinite(parsed)) {
      setDraft(String(value));
      return;
    }
    const next = Math.trunc(Math.max(min, Math.min(max ?? Number.POSITIVE_INFINITY, parsed)));
    setDraft(String(next));
    if (next !== value) onCommit(next);
  };
  return (
    <div className="flex items-center gap-1.5">
      <input
        type="number"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={draft}
        className={`${BTN_INPUT}${className ? ` ${className}` : ""}`}
        onFocus={() => {
          focused.current = true;
        }}
        onBlur={() => {
          focused.current = false;
          commit();
        }}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || isImeEnter(e)) return;
          e.preventDefault();
          e.currentTarget.blur();
        }}
      />
      {unit && <span className="shrink-0 text-ui-caption text-muted-foreground">{unit}</span>}
    </div>
  );
}

/** Multiline chrome shared by the kit's textareas: height adjustment is the
 * kit's own grip (`.ui-resize`) instead of Chromium's corner handle, so a drag
 * writes an explicit height and `resize-none` keeps the browser out of the
 * painting. Mouse-only and decorative. */
function FieldTextarea({
  resizable = true,
  className = "",
  style,
  ref,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement> & {
  resizable?: boolean;
  ref?: Ref<HTMLTextAreaElement>;
}) {
  const boxRef = useRef<HTMLTextAreaElement | null>(null);
  const [height, setHeight] = useState<number | null>(null);
  const attachRef = (el: HTMLTextAreaElement | null) => {
    boxRef.current = el;
    if (typeof ref === "function") ref(el);
    else if (ref) (ref as MutableRefObject<HTMLTextAreaElement | null>).current = el;
  };
  const startDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    const originY = event.clientY;
    const base = height ?? boxRef.current?.getBoundingClientRect().height ?? 0;
    const move = (e: PointerEvent) => {
      const next = Math.max(40, Math.min(window.innerHeight - 120, base + (e.clientY - originY)));
      setHeight(next);
    };
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
  };
  return (
    /* grid + content-start: the row keeps the textarea's own height even when an
       outer grid stretches this wrapper, so the grip always lands on the
       textarea's own bottom-right corner instead of the wrapper's. */
    <div className="relative grid content-start">
      <textarea
        ref={attachRef}
        className={`w-full resize-none col-start-1 row-start-1${className ? ` ${className}` : ""}`}
        style={height !== null ? { ...style, height } : style}
        {...rest}
      />
      {resizable ? (
        <div
          className="ui-resize col-start-1 row-start-1 self-end justify-self-end"
          aria-hidden="true"
          onPointerDown={startDrag}
        />
      ) : null}
    </div>
  );
}

/** Live multi-line field. */
export function TextArea({
  mono = false,
  invalid = false,
  resizable = true,
  className = "",
  ref,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement> & {
  mono?: boolean;
  invalid?: boolean;
  /** Off for editors that size themselves (the inline message editor). */
  resizable?: boolean;
  ref?: Ref<HTMLTextAreaElement>;
}) {
  return (
    <FieldTextarea
      resizable={resizable}
      ref={ref}
      spellCheck={false}
      aria-invalid={invalid || undefined}
      className={`${BTN_INPUT}${mono ? " font-mono" : ""}${invalid ? " border-destructive/60" : ""}${
        className ? ` ${className}` : ""
      }`}
      {...rest}
    />
  );
}

/** Multi-line field with blur commit. */
export function CommitTextArea({
  value,
  onCommit,
  normalize = (v) => v.trim(),
  mono = false,
  label,
  rows = 3,
  resizable = true,
  className = "",
  ...rest
}: Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "value" | "onChange"> & {
  value: string;
  onCommit: (value: string) => void;
  normalize?: (v: string) => string;
  mono?: boolean;
  label: string;
  resizable?: boolean;
}) {
  const field = useCommitDraft(value, normalize, onCommit);
  return (
    <FieldTextarea
      resizable={resizable}
      rows={rows}
      spellCheck={false}
      aria-label={label}
      value={field.draft}
      className={`${BTN_INPUT}${mono ? " font-mono" : ""}${className ? ` ${className}` : ""}`}
      onFocus={field.onFocus}
      onBlur={field.onBlur}
      onChange={(e) => field.setDraft(e.target.value)}
      {...rest}
    />
  );
}

/** Line-list field (one entry per line): blank lines are dropped on commit and
 * the textarea mirrors the stored form so dropped lines never stay on screen. */
export function LinesCommitTextArea({
  value,
  onCommit,
  label,
  rows = 3,
  placeholder,
  className = "",
}: {
  value: string[];
  onCommit: (value: string[]) => void;
  label: string;
  rows?: number;
  placeholder?: string;
  className?: string;
}) {
  const serialized = value.join("\n");
  return (
    <CommitTextArea
      label={label}
      rows={rows}
      placeholder={placeholder}
      mono
      className={`leading-relaxed${className ? ` ${className}` : ""}`}
      value={serialized}
      normalize={(v) =>
        v
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean)
          .join("\n")
      }
      onCommit={(next) => onCommit(next.split("\n").filter(Boolean))}
    />
  );
}

/**
 * Overlay menu row — the home of the menu-item language (mode/model menus,
 * custom selects). Optional leading icon, optional caption description, and a
 * trailing check for the active choice. Value pickers get `role="menuitemradio"`
 * + `aria-checked` so screen readers announce the current selection; action
 * rows stay `menuitem`. Danger rows carry `data-variant="danger"` (the
 * Dropdown keyboard nav skips them, matching the destructive-first rule).
 */
export function MenuItem({
  selected = false,
  role = "menuitem",
  description,
  icon,
  danger = false,
  disabled = false,
  bare = false,
  ariaLabel,
  title,
  className = "",
  onClick,
  children,
}: {
  selected?: boolean;
  /** `menuitemradio` / `menuitemcheckbox` for value pickers — every option in a
   * value group carries the radio role, only the active one is checked. Plain
   * action rows stay `menuitem` (aria-checked is invalid there). */
  role?: "menuitem" | "menuitemradio" | "menuitemcheckbox";
  description?: string;
  icon?: ReactNode;
  danger?: boolean;
  disabled?: boolean;
  /**
   * Keep the caller's own row layout (icon-only actions, the session
   * switcher's two-line rows) while still routing through the kit's button
   * semantics. Only `role` / `aria-checked` / `data-variant` / `disabled` and
   * the accessible name are kit-owned; every class and child comes from the
   * caller so the row paints exactly as before.
   */
  bare?: boolean;
  ariaLabel?: string;
  title?: string;
  className?: string;
  onClick: () => void;
  children: ReactNode;
}) {
  const checkable = role === "menuitemradio" || role === "menuitemcheckbox";
  if (bare) {
    return (
      <button
        type="button"
        role={role}
        aria-label={ariaLabel}
        aria-checked={checkable ? selected : undefined}
        data-variant={danger ? "danger" : undefined}
        title={title}
        disabled={disabled}
        onClick={onClick}
        className={className}
      >
        {children}
      </button>
    );
  }
  return (
    <button
      type="button"
      role={role}
      aria-checked={checkable ? selected : undefined}
      data-variant={danger ? "danger" : undefined}
      disabled={disabled}
      onClick={onClick}
      className={`flex w-full items-start gap-2 px-3 py-1.5 text-left transition-colors duration-200 disabled:pointer-events-none disabled:opacity-40 ${
        danger ? "hover:bg-destructive/10" : "hover:bg-accent/50"
      }${className ? ` ${className}` : ""}`}
    >
      {icon ? (
        <span className={`mt-0.5 shrink-0 ${danger ? "text-destructive" : "text-muted-foreground"}`}>{icon}</span>
      ) : null}
      <span className="min-w-0 flex-1">
        <span className={`flex items-center gap-1 text-ui-label ${danger ? "text-destructive" : "text-foreground"}`}>
          <span className="truncate">{children}</span>
          {selected ? <Check className={`${ICON_INLINE} shrink-0 text-primary`} /> : null}
        </span>
        {description ? <span className="block text-ui-caption text-muted-foreground">{description}</span> : null}
      </span>
    </button>
  );
}

/**
 * Empty placeholder for list / panel bodies. Hosts pass the source string as
 * children so its t() key stays at the call site. `className` replaces the
 * default entirely — a few hosts (the board's live log) already own their
 * padding and must not inherit the standard rhythm.
 */
export function EmptyState({
  children,
  className = "px-2 py-3 text-ui-caption text-muted-foreground",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={className}>{children}</div>;
}

export type SelectOption = { value: string; label: string; description?: string; disabled?: boolean };

/**
 * Value picker rendered as an overlay menu (the acrylic menu the mode dropdown
 * uses) instead of a native `<select>`: the OS popup ignores the panel's overlay
 * language (radius, acrylic surface, selection check, secondary captions).
 * Trigger keeps the text-field chrome (`BTN_INPUT`) at the two control heights;
 * the menu uses Dropdown's "content" width policy: never narrower than the
 * field, growing with the longest option text up to 28rem / the viewport so a
 * long `description` reads as a sentence instead of a one-character column.
 */
export function Select({
  options,
  value,
  onChange,
  ariaLabel,
  size = "md",
  disabled = false,
  align = "left",
  direction = "down",
  className = "",
  wrapperClass = "",
  menuClass = "",
}: {
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  ariaLabel: string;
  size?: "md" | "sm";
  disabled?: boolean;
  align?: "left" | "right";
  direction?: "down" | "up";
  className?: string;
  wrapperClass?: string;
  menuClass?: string;
}) {
  const current = options.find((option) => option.value === value);
  return (
    <Dropdown
      align={align}
      direction={direction}
      disabled={disabled}
      wrapperClass={wrapperClass}
      menuWidth="content"
      menuClass={menuClass}
      trigger={(open) => (
        <button
          type="button"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={ariaLabel}
          title={ariaLabel}
          disabled={disabled}
          className={`${BTN_INPUT} inline-flex ${size === "sm" ? "h-6" : "h-7"} w-full min-w-0 items-center gap-1.5 disabled:pointer-events-none disabled:opacity-40${
            open ? " border-primary/50" : ""
          }${className ? ` ${className}` : ""}`}
        >
          <span
            className={`min-w-0 flex-1 truncate text-left${size === "sm" ? " text-ui-caption" : ""}`}
          >
            {current?.label ?? ""}
          </span>
          <ChevronDown className={`${ICON_INLINE} shrink-0 opacity-60`} />
        </button>
      )}
    >
      {(close) => (
        <>
          {options.map((option) => (
            <MenuItem
              key={option.value}
              role="menuitemradio"
              selected={option.value === value}
              description={option.description}
              disabled={option.disabled ?? false}
              onClick={() => {
                if (option.value !== value) onChange(option.value);
                close();
              }}
            >
              {option.label}
            </MenuItem>
          ))}
        </>
      )}
    </Dropdown>
  );
}

/** Search field embedded in menus/lists: transparent inside a bordered
 * wrapper, focus feedback is the wrapper's inset ring (`--shadow-focus-soft`),
 * not an outward ring on the bare input. */
export function SearchInput({
  value,
  onChange,
  placeholder,
  ariaLabel,
  mono = false,
  icon = true,
  autoFocus = false,
  className = "",
  onKeyDown,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel: string;
  mono?: boolean;
  icon?: boolean;
  autoFocus?: boolean;
  className?: string;
  onKeyDown?: (e: ReactKeyboardEvent<HTMLInputElement>) => void;
}) {
  return (
    <div
      className={`flex items-center gap-2 rounded-md border border-border bg-editor/60 px-2.5 py-1.5 transition-colors duration-200 focus-within:border-primary/40 focus-within:shadow-focus-soft${
        className ? ` ${className}` : ""
      }`}
    >
      {icon && <Search className="size-3.5 shrink-0 text-muted-foreground" />}
      <input
        type="text"
        autoFocus={autoFocus}
        spellCheck={false}
        aria-label={ariaLabel}
        value={value}
        placeholder={placeholder}
        className={`w-full min-w-0 bg-transparent text-ui-body text-foreground outline-none placeholder:text-muted-foreground/80${
          mono ? " font-mono text-ui-caption" : ""
        }`}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
      />
    </div>
  );
}

/* --- selection -------------------------------------------------------------- */

/** Switch (role=switch): 20×36 track, 14px knob. The visible label lives in
 * the row; the control carries only the accessible name. */
export function Switch({
  checked,
  onChange,
  label,
  disabled = false,
  className = "",
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className={`press relative mt-0.5 inline-flex h-[20px] w-[36px] shrink-0 items-center rounded-full border transition-colors duration-200 disabled:pointer-events-none disabled:opacity-40 ${
        checked ? "border-primary/50 bg-primary/70" : "border-border bg-border/70"
      }${className ? ` ${className}` : ""}`}
      onClick={() => onChange(!checked)}
    >
      <span
        className={`inline-block size-[14px] rounded-full bg-white shadow-sm transition-transform duration-200 ${
          checked ? "translate-x-[19px]" : "translate-x-[2px]"
        }`}
      />
    </button>
  );
}

/** Checkbox: a native input (keyboard + screen-reader semantics) drawn with
 * `.ui-checkbox` so the box matches the radius/colour system instead of the
 * browser's accent colour. `label` renders as adjacent text; without it the
 * control is labelled by `ariaLabel`. */
export function Checkbox({
  checked,
  onChange,
  ariaLabel,
  label,
  title,
  disabled = false,
  className = "",
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  ariaLabel?: string;
  /** Visible adjacent text (wraps the input in a clickable label). */
  label?: string;
  title?: string;
  disabled?: boolean;
  className?: string;
}) {
  const box = (
    <input
      type="checkbox"
      className={`ui-checkbox shrink-0${disabled ? " disabled:pointer-events-none disabled:opacity-40" : ""}${
        className ? ` ${className}` : ""
      }`}
      checked={checked}
      disabled={disabled}
      title={label ? undefined : title}
      aria-label={label ? undefined : ariaLabel}
      onChange={(e) => onChange(e.target.checked)}
    />
  );
  if (!label) return box;
  return (
    <label
      className={`inline-flex shrink-0 cursor-pointer items-center gap-1 text-ui-label text-muted-foreground${
        disabled ? " pointer-events-none opacity-40" : ""
      }`}
      title={title}
    >
      {box}
      <span>{label}</span>
    </label>
  );
}

/** Pill control. With `active` it is a toggle (`aria-pressed`); without it it
 * is a quiet pill action (preset entries, model shortcuts) that advances a
 * form rather than holding a state. */
export function ToggleChip({
  active,
  mono = false,
  className = "",
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean; mono?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={`press rounded-full border px-2 py-0.5 text-ui-caption transition-colors duration-200 disabled:pointer-events-none disabled:opacity-40 ${
        active
          ? "border-primary/50 bg-primary/10 font-semibold text-primary"
          : "border-border text-muted-foreground hover:border-primary/40 hover:bg-accent/60 hover:text-foreground"
      }${mono ? " font-mono" : ""}${className ? ` ${className}` : ""}`}
      {...rest}
    >
      {children}
    </button>
  );
}

/**
 * Radio / checkbox option group (question cards). Arrow keys move focus among
 * enabled options (Home/End jump to the ends); Enter/Space select through the
 * option's own button handler. `multi` swaps radiogroup → group semantics
 * (checkboxes keep per-item tabindex, no roving selection).
 */
export function OptionGroup({
  ariaLabel,
  multi = false,
  className = "",
  children,
}: {
  ariaLabel: string;
  multi?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "ArrowLeft" && e.key !== "ArrowRight" && e.key !== "Home" && e.key !== "End") return;
    const items = Array.from(ref.current?.querySelectorAll<HTMLButtonElement>("button:not([disabled])") ?? []);
    if (items.length === 0) return;
    const at = document.activeElement instanceof HTMLButtonElement ? items.indexOf(document.activeElement) : -1;
    let next = -1;
    if (e.key === "ArrowDown" || e.key === "ArrowRight") next = at < 0 ? 0 : (at + 1) % items.length;
    else if (e.key === "ArrowUp" || e.key === "ArrowLeft") next = at < 0 ? items.length - 1 : (at - 1 + items.length) % items.length;
    else if (e.key === "Home") next = 0;
    else next = items.length - 1;
    e.preventDefault();
    items[next]?.focus();
  };
  return (
    <div
      ref={ref}
      role={multi ? "group" : "radiogroup"}
      aria-label={ariaLabel}
      className={className}
      onKeyDown={onKeyDown}
    >
      {children}
    </div>
  );
}

/** One option inside an OptionGroup: indicator + label + optional description.
 * `emphasis` marks the recommended row of a one-shot choice (primary outline +
 * light fill) without claiming a persisted selection; `ariaLabel` keeps the
 * accessible name exact when the visible label and description differ. */
export function OptionCard({
  type = "radio",
  checked,
  disabled = false,
  label,
  description,
  title,
  icon,
  onClick,
  className = "",
  ariaLabel,
  emphasis = false,
}: {
  type?: "radio" | "checkbox";
  checked: boolean;
  disabled?: boolean;
  label: ReactNode;
  description?: ReactNode;
  title?: string;
  /** Domain icon replacing the radio/checkbox indicator (role/aria stay). */
  icon?: ReactNode;
  onClick: () => void;
  className?: string;
  /** Explicit accessible name (defaults to the visible label + description). */
  ariaLabel?: string;
  /** Primary-tinted row for the recommended option of a one-shot choice. */
  emphasis?: boolean;
}) {
  const Indicator =
    type === "checkbox" ? (checked ? CheckSquare : Square) : checked ? CircleDot : Circle;
  return (
    <button
      type="button"
      role={type === "checkbox" ? "checkbox" : "radio"}
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      title={title}
      onClick={onClick}
      className={`press flex items-start gap-1.5 rounded-lg border px-2.5 py-1.5 text-left text-ui-caption transition-all duration-200 shadow-card disabled:pointer-events-none disabled:opacity-40 ${
        checked
          ? "border-primary/60 bg-primary/10 shadow-card"
          : emphasis
            ? "border-primary/40 bg-primary/10"
            : "border-border bg-surface/80 hover:border-primary/30 hover:bg-surface-2"
      }${className ? ` ${className}` : ""}`}
    >
      {icon ?? (
        <Indicator
          className={`mt-px size-3.5 shrink-0 ${checked ? "text-primary" : "text-muted-foreground/80"}`}
        />
      )}
      <span className="min-w-0">
        <span className={`block font-medium leading-tight ${checked ? "text-primary" : "text-foreground"}`}>
          {label}
        </span>
        {description && <span className="mt-0.5 block leading-snug text-muted-foreground">{description}</span>}
      </span>
    </button>
  );
}

/** Slider (range): 4px track with a primary-filled portion, 14px knob. Commit
 * timing matches the settings rows — live during drag, written on pointerup /
 * blur / arrow key, so a drag never fires a host write per pixel. */
export function Slider({
  value,
  min = 0,
  max = 100,
  step = 1,
  label,
  format,
  onCommit,
  className = "",
}: {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  label: string;
  /** Value readout (e.g. `(v) => `${v}%`); omit for none. */
  format?: (value: number) => ReactNode;
  onCommit: (value: number) => void;
  className?: string;
}) {
  const [draft, setDraft] = useState(value);
  const last = useRef(value);
  useEffect(() => {
    if (last.current === value) return;
    last.current = value;
    setDraft(value);
  }, [value]);
  const commit = () => {
    if (draft !== value) onCommit(draft);
  };
  const pct = max > min ? ((draft - min) / (max - min)) * 100 : 0;
  return (
    <div className={`flex w-full items-center gap-2${className ? ` ${className}` : ""}`}>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={draft}
        aria-label={label}
        className="ui-slider w-full"
        style={{ background: `linear-gradient(to right, var(--primary) ${pct}%, var(--border) ${pct}%)` }}
        onChange={(e) => setDraft(Number(e.target.value))}
        onPointerUp={commit}
        onBlur={commit}
        onKeyUp={(e) => {
          if (e.key.startsWith("Arrow")) commit();
        }}
      />
      {format && (
        <span className="w-9 shrink-0 text-right text-ui-caption tabular-nums text-muted-foreground">
          {format(draft)}
        </span>
      )}
    </div>
  );
}

/* --- tabs -------------------------------------------------------------------
 * Tabs are page navigation (role=tablist + roving tabindex); in-page selection
 * uses Segmented / ToggleChip instead. Keep the two semantics separate — the
 * audit finding was one feature with two entry points.
 * ------------------------------------------------------------------------- */

export function TabButton({
  active,
  icon,
  children,
  onActivate,
  id,
  controls,
  refCallback,
  className = "",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  active: boolean;
  icon?: ReactNode;
  children: ReactNode;
  onActivate: () => void;
  id?: string;
  /** id of the panel this tab controls. */
  controls?: string;
  refCallback?: (el: HTMLButtonElement | null) => void;
}) {
  return (
    <button
      type="button"
      role="tab"
      id={id}
      aria-selected={active}
      aria-current={active ? "page" : undefined}
      aria-controls={controls}
      // Roving tabindex: only the active tab is in the Tab chain; arrows move
      // between the rest (see rovingTabKeyDown).
      tabIndex={active ? 0 : -1}
      ref={refCallback}
      onClick={onActivate}
      className={`press flex items-center gap-2 whitespace-nowrap rounded-lg px-2.5 py-2 text-left text-ui-body transition-all duration-200 ${
        active ? "bg-primary/10 font-semibold text-primary" : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
      }${className ? ` ${className}` : ""}`}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
}

/** Roving-tabindex keyboard handler for a tablist (Arrow/Home/End). */
export function rovingTabKeyDown<T extends string>(
  tabs: T[],
  active: T,
  onSelect: (tab: T) => void,
  focus: (tab: T) => void,
): (e: ReactKeyboardEvent<HTMLElement>) => void {
  return (e) => {
    const at = tabs.indexOf(active);
    if (at < 0) return;
    let next = -1;
    if (e.key === "ArrowDown" || e.key === "ArrowRight") next = (at + 1) % tabs.length;
    else if (e.key === "ArrowUp" || e.key === "ArrowLeft") next = (at - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = tabs.length - 1;
    else return;
    e.preventDefault();
    const id = tabs[next]!;
    onSelect(id);
    focus(id);
  };
}

/* --- floating capsules + toasts ----------------------------------------------
 * The bottom floating family (streaming pill / jump-to-latest / expand-older /
 * toast pills) is one species: `rounded-full` + `--shadow-float`. `--shadow-panel`
 * collapses on a ~30px capsule (its -24px spread shrinks the rect by 48px), so
 * pills must never use it.
 * -------------------------------------------------------------------------- */

export type FloatTone = "neutral" | "primary" | "warning" | "danger" | "decision";

const FLOAT_TONES: Record<FloatTone, string> = {
  neutral: "acrylic-pop border border-border text-foreground shadow-float",
  primary: "bg-primary text-primary-foreground shadow-float",
  warning: "border border-warning/50 bg-warning/15 text-warning shadow-float backdrop-blur-md",
  danger: "border border-destructive/45 bg-destructive/15 text-destructive shadow-float backdrop-blur-md",
  decision: "acrylic-pop border-primary/45 text-foreground shadow-float",
};

export function FloatPill({
  tone = "neutral",
  size = "md",
  className = "",
  children,
}: {
  tone?: FloatTone;
  /** `md` = 13px body (toast), `sm` = 12px caption (streaming band). */
  size?: "md" | "sm";
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={`inline-flex items-center gap-2 rounded-full shadow-float ${
        size === "md" ? "px-3 py-2 text-ui-label leading-snug" : "px-4 py-1.5 text-ui-caption font-medium"
      } ${FLOAT_TONES[tone]}${className ? ` ${className}` : ""}`}
    >
      {children}
    </div>
  );
}

/** Interactive floating chip (jump-to-latest / expand-older). */
export function FloatChip({
  children,
  className = "",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={`press inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-1 text-ui-caption font-medium text-foreground shadow-float hover:bg-surface-2${
        className ? ` ${className}` : ""
      }`}
      {...rest}
    >
      {children}
    </button>
  );
}

/** Live countdown chip ("Ns"), anchored to the host's absolute epoch deadline
 * so the UI never drifts from message round-trip latency. Shared by the toast
 * stack pills and the streaming pill's merged countdown. */
export function CountdownSeconds({ deadline }: { deadline: number }) {
  const [secs, setSecs] = useState(Math.ceil((deadline - Date.now()) / 1000));
  useEffect(() => {
    let last = -1;
    const tick = () => {
      const left = Math.max(0, deadline - Date.now());
      const s = Math.ceil(left / 1000);
      if (s !== last) {
        last = s;
        setSecs(s);
      }
    };
    tick();
    const iv = setInterval(tick, 250);
    return () => clearInterval(iv);
  }, [deadline]);
  return <span className="ml-0.5 shrink-0 font-mono tabular-nums opacity-80">{secs}s</span>;
}

/** Domain icon for a sticky notice that asks for a decision, so the pill reads
 * as its own species instead of a generic info dot. */
const TOAST_ACTION_ICON: Record<string, typeof Info> = {
  "memory-review": Brain,
};

/** Decision-card species for a sticky notice that carries previews (the
 * auto-memory candidate batch): the approval-card family — eyebrow + title,
 * the lines that would be written, and one actions row. The primary button is
 * the ONLY forward channel; 「忽略」and the header X retire the notice, so no
 * second affordance competes with the decision. */
function ToastCard({ toast, dismiss }: { toast: ToastItem; dismiss: (id: number) => void }) {
  const previews = toast.preview ?? [];
  return (
    <div className="acrylic glow-ring card-lift pointer-events-auto stream-in w-full max-w-[min(100%,34rem)] rounded-xl border border-primary/45">
      <div className="flex items-center gap-2 border-b border-border/60 px-3 py-2">
        <Brain className={`${ICON_INLINE} shrink-0 text-primary`} />
        <span className="block min-w-0 flex-1 space-y-0.5">
          <span className="block text-ui-micro tracking-wide text-muted-foreground/85">
            {t("iFlow 建议沉淀记忆")}
          </span>
          <span className="block truncate text-ui-label font-semibold leading-tight">{toast.message}</span>
        </span>
        <IconButton
          icon={<X className={ICON_INLINE} />}
          label={t("关闭")}
          size="sm"
          className="ml-auto"
          onClick={() => dismiss(toast.id)}
        />
      </div>
      {previews.length > 0 && (
        <div className="space-y-1 px-3 py-2">
          {previews.map((item, index) => (
            <div key={index} className="flex items-start gap-1.5">
              <Chip tone={item.scope === "project" ? "primary" : "muted"}>
                {item.scope === "project" ? t("项目") : t("全局")}
              </Chip>
              <span className="min-w-0 flex-1 break-words text-ui-caption leading-relaxed text-foreground/90">
                {item.text}
              </span>
            </div>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-1.5 border-t border-border/60 px-3 py-2">
        {toast.action && (
          <Button
            variant="primary"
            size="sm"
            icon={<Check className={`${ICON_INLINE} shrink-0`} />}
            onClick={() =>
              useChat.getState().send({ type: "toastAction", actionId: toast.action!.actionId, toastId: toast.toastId })
            }
          >
            {toast.action.label}
          </Button>
        )}
        <Button variant="secondary" size="sm" onClick={() => dismiss(toast.id)}>
          {t("忽略")}
        </Button>
        <span className="ml-auto text-ui-micro text-muted-foreground/80">{t("确认后才会写入记忆")}</span>
      </div>
    </div>
  );
}

/** One toast pill — overlay species, not a transcript card: the bottom
 * floating capsule family, so it rounds full rather than taking the 12px card
 * radius. Click semantics: sticky pills close on the message body, plain
 * toasts dismiss on click, and host-owned waits (countdown / display-only /
 * persistent) stay non-clickable because the host owns their lifecycle. An
 * actionable pill is never wrapped in the dismiss button — nesting buttons is
 * invalid HTML and used to swallow the whole action. */
function ToastPill({ toast, suppressCompressAction }: { toast: ToastItem; suppressCompressAction?: boolean }) {
  const dismiss = useChat((s) => s.dismissToast);
  const hasActions = (toast.actions?.length ?? 0) > 0 || Boolean(toast.action);
  const clickable =
    toast.sticky ||
    !(toast.countdownDeadline !== undefined || toast.displayOnly || toast.persistent || hasActions);
  // Host-owned waits (displayOnly + no action — e.g. 「正在等待 N 个子会话汇报」
  // and the auto-compress turn) are pure status lines sitting on top of the
  // transcript, and they never go away while the work runs, so they end up
  // covering the text the user is trying to read (user screenshot
  // 2026-11-15). Hovering therefore yields: the pill fades out AND drops
  // pointer events, handing its box (clicks + text selection) back to the
  // transcript; the next pointermove that leaves that box brings it back.
  //
  // Why not pure CSS `:hover { opacity: 0; pointer-events: none }`? That is a
  // circular hit test — dropping pointer-events removes the hover that hides
  // it, so the pill flickers. The box is captured before it yields instead.
  // Actionable toasts (countdown retry / 立即压缩 / sticky decisions) are
  // deliberately excluded: their click target must never vanish under the
  // pointer.
  const yieldable = !clickable && toast.displayOnly === true && !hasActions;
  const [yielded, setYielded] = useState(false);
  const yieldWrap = useRef<HTMLDivElement | null>(null);
  const yieldBox = useRef<{ left: number; top: number; right: number; bottom: number } | null>(null);
  useEffect(() => {
    if (!yielded) return;
    const onMove = (e: PointerEvent) => {
      const box = yieldBox.current;
      if (!box) return;
      if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) {
        setYielded(false);
      }
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [yielded]);
  // A preview-bearing sticky notice is a decision, not a status line.
  if (toast.sticky && toast.preview && toast.preview.length > 0) {
    return <ToastCard toast={toast} dismiss={dismiss} />;
  }
  const waiting = toast.level === "info" && toast.displayOnly;
  const Icon =
    toast.level === "warning"
      ? AlertTriangle
      : toast.level === "error"
        ? XCircle
        : waiting
          ? Loader2
          : TOAST_ACTION_ICON[toast.action?.actionId ?? ""] ?? Info;
  const tone: FloatTone =
    toast.level === "error"
      ? "danger"
      : toast.level === "warning"
        ? "warning"
        : toast.sticky
          ? "decision"
          : "neutral";
  const body = (
    <>
      <Icon
        className={`${ICON_INLINE} shrink-0 ${waiting || toast.level === "info" ? "text-primary" : ""} ${waiting ? "animate-spin" : ""}`}
      />
      <span className="break-words text-left">{toast.message}</span>
      {toast.countdownDeadline !== undefined && <CountdownSeconds deadline={toast.countdownDeadline} />}
    </>
  );
  // M1 P0-6: an inline action (e.g. 立即压缩) rides its own button; the
  // compress action is suppressed while a turn owns the session. A toast may
  // carry several actions (QQ lease 等待 / 接管): `actions` wins over `action`.
  const inlineActions = toast.actions?.length ? toast.actions : toast.action ? [toast.action] : [];
  // The action wears the pill's tone: a neutral grey chip on an amber notice
  // reads as an unrelated control (the 立即压缩 button on the context warning).
  // Per-action `variant` hints (e.g. 等待 = secondary, 接管 = warning-soft) let
  // a multi-choice card distinguish the safe default from the real action.
  const defaultActionVariant: ButtonVariant = toast.sticky
    ? "primary"
    : toast.level === "warning"
      ? "warning-soft"
      : toast.level === "error"
        ? "danger-soft"
        : "secondary";
  const actionButtons = inlineActions
    .filter((action) => !(suppressCompressAction && action.actionId === "compress"))
    .map((action) => {
      const variant = action.variant ?? defaultActionVariant;
      return (
        <Button
          key={action.actionId}
          variant={variant}
          size="sm"
          className={variant === "secondary" ? "border-current/45 font-medium opacity-90 hover:opacity-100" : ""}
          onClick={() =>
            useChat.getState().send({ type: "toastAction", actionId: action.actionId, toastId: toast.toastId })
          }
        >
          {action.label}
        </Button>
      );
    });
  const pill = (
    <FloatPill
      tone={tone}
      className={yieldable ? "stream-in max-w-full" : "pointer-events-auto stream-in max-w-[92%]"}
    >
      {clickable ? (
        <button
          type="button"
          onClick={() => dismiss(toast.id)}
          title={toast.sticky ? t("关闭") : undefined}
          className="flex min-w-0 items-center gap-1.5 text-left"
        >
          {body}
        </button>
      ) : (
        <span className="flex min-w-0 items-center gap-1.5 text-left">{body}</span>
      )}
      {actionButtons}
      {toast.sticky ? (
        <IconButton icon={<X className={ICON_INLINE} />} label={t("关闭")} size="sm" onClick={() => dismiss(toast.id)} />
      ) : null}
    </FloatPill>
  );
  if (!yieldable) return pill;
  // The wrapper keeps the hit area while shown (the pill inherits
  // `pointer-events: auto` from it) and becomes click-through once yielded, so
  // the invisible capsule never swallows a selection drag on the transcript.
  // `opacity` lives on the wrapper, not the pill: `stream-in` keeps its final
  // keyframe applied (`fill-mode: both`), and an animation's opacity would
  // out-rank the utility class on the same element.
  return (
    <div
      ref={yieldWrap}
      data-toast-yield={yielded ? "hidden" : "shown"}
      onPointerEnter={(e) => {
        if (yielded || e.pointerType === "touch") return;
        const rect = yieldWrap.current?.getBoundingClientRect();
        yieldBox.current = rect
          ? { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom }
          : null;
        setYielded(true);
      }}
      className={`flex max-w-[92%] justify-center transition-opacity duration-150 motion-reduce:transition-none ${
        yielded ? "pointer-events-none opacity-0" : "pointer-events-auto"
      }`}
    >
      {pill}
    </div>
  );
}

/** Transient host notices, rendered as a centered stack above the streaming
 * indicator. Bottom-anchored pending cards (approval / question) and the
 * floating bottom band are cleared via `--pending-card-h` / `--stream-pill-h`;
 * the stack bottom is computed from those measured heights, never a fixed
 * offset. */
export function ToastStack({
  skipToastId,
  suppressCompressAction,
  rideBand,
}: {
  skipToastId?: number;
  /** A turn owns the session: hide the 立即压缩 action (the host refuses it). */
  suppressCompressAction?: boolean;
  /** A sticky bottom band is on screen: the stack rides above it. */
  rideBand?: boolean;
}) {
  const toasts = useChat((s) => s.toasts);
  const visible = skipToastId === undefined ? toasts : toasts.filter((x) => x.id !== skipToastId);
  if (visible.length === 0) return null;
  return (
    <div
      className="pointer-events-none absolute inset-x-0 z-20 flex flex-col items-center gap-1.5 px-3"
      style={{
        bottom: rideBand
          ? "calc(2.5rem + var(--pending-card-h, 0px) + var(--stream-pill-h, 0px))"
          : "calc(3.5rem + var(--pending-card-h, 0px))",
      }}
    >
      {visible.map((toast) => (
        <ToastPill key={toast.id} toast={toast} suppressCompressAction={suppressCompressAction} />
      ))}
    </div>
  );
}