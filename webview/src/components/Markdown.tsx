import { memo, useEffect, useMemo, useRef, useState } from "react";
import { marked } from "marked";
import DOMPurify from "dompurify";
import { useChat } from "../store";
import { escapeHtml, renderCodeBlock } from "../highlight";
import { t } from "../i18n";

marked.setOptions({ gfm: true, breaks: true });

// Fenced code blocks are syntax-highlighted per language (hljs token spans
// colored by the --syn-* design tokens). The highlighted HTML is part of the
// marked output and passes through the same DOMPurify sanitize step below.
// P1-7: ```mermaid fences become a lazy-render placeholder instead — its
// initial DOM is a plain code block, so a failed/absent mermaid render falls
// back to the highlighted source with zero extra machinery.
marked.use({
  renderer: {
    code({ text, lang }) {
      const id = (lang ?? "").split(/\s+/)[0] ?? "";
      if (id === "mermaid") {
        return `<div class="mermaid-block" data-state="pending"><pre><code class="hljs language-mermaid">${escapeHtml(text)}</code></pre></div>\n`;
      }
      return renderCodeBlock(text, lang);
    },
  },
});

// --- P1-7 Mermaid lazy rendering --------------------------------------------
// mermaid (~MBs) must not ride the first paint: the module is dynamically
// imported on the first ```mermaid fence. Dynamic-import chunks inherit the
// entry script's CSP nonce in Chromium (the webview's script-src is nonce-
// only), so the lazy chunk loads without loosening the CSP.
// securityLevel "strict" (mermaid's official CSP recommendation) escapes all
// label HTML; htmlLabels off keeps the SVG pure vector+text (no
// foreignObject). The produced SVG still gets its own DOMPurify pass with a
// svg profile that whitelists the inline style attributes mermaid emits —
// the main markdown sanitizer FORBIDS style, so this output must never be
// routed through that config.
let mermaidLoader: Promise<typeof import("mermaid").default> | null = null;
function loadMermaid(): Promise<typeof import("mermaid").default> {
  if (!mermaidLoader) {
    mermaidLoader = import("mermaid").then((m) => {
      const mermaid = m.default;
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: "strict",
        theme: document.documentElement.classList.contains("dark") ? "dark" : "default",
        flowchart: { htmlLabels: false },
      });
      return mermaid;
    });
    mermaidLoader.catch(() => {
      // A failed load must not poison later fences (e.g. a transient chunk
      // fetch failure): drop the memo so the next block retries.
      mermaidLoader = null;
    });
  }
  return mermaidLoader;
}

/** source → svg cache: streaming re-parses rewrite innerHTML constantly and
 * a completed diagram must not re-render on every patch. FIFO-capped. */
const mermaidCache = new Map<string, Promise<string>>();
const MERMAID_CACHE_MAX = 32;
let mermaidSeq = 0;

const MERMAID_SANITIZE = {
  USE_PROFILES: { svg: true, svgFilters: true },
  ADD_TAGS: ["style"],
  ADD_ATTR: ["style"],
};

/**
 * P2-2 streaming markdown throttle: the streaming tail re-renders up to
 * 12.5/s, and each render re-parses + re-sanitizes the WHOLE block text
 * (O(size) — a long answer accumulates into tens of KB). Parse rate is
 * throttled by text length tier: short text (fast) stays live, long text
 * drops to 400ms so the parse work stays bounded while tokens stream.
 */
const PARSE_THROTTLE_MS = (chars: number): number => {
  if (chars <= 2_000) return 0;
  if (chars <= 8_000) return 200;
  return 400;
};

// W1: tightened config. `target` never had an effect (clicks are intercepted
// and routed through openExternal); iframe/form/style are forbidden
// explicitly to survive upstream default changes — style injection used to
// rely entirely on DOMPurify's default attribute allowlist.
const SANITIZE_CONFIG = {
  FORBID_TAGS: ["iframe", "form"],
  FORBID_ATTR: ["style", "target"],
};

/**
 * P2-3 parse cache: `marked.parse` + DOMPurify + hljs highlighting is O(text)
 * and used to run again for every render of a block. The same source shows
 * up more than once (a plan body and the message quoting it, a directive
 * segment and its parent block), and every completed block was re-parsed
 * whenever the transcript re-rendered (usage refresh, toasts, a sibling
 * block changing). The cache maps the raw markdown source to the sanitized
 * HTML.
 *
 * Capacity is bounded on BOTH axes — entry count and total characters
 * (source + html) — so a long streaming answer can never grow the cache
 * without limit. Eviction is LRU: a hit moves the entry to the newest
 * position, the oldest entries are dropped first.
 *
 * The key carries a version tag: the parse inputs (marked `gfm`/`breaks`,
 * the DOMPurify config, the code renderer) are module constants today, but
 * changing any of them must invalidate the cached HTML.
 */
const PARSE_CACHE_VERSION = "md-v1";
const PARSE_CACHE_MAX_ENTRIES = 32;
const PARSE_CACHE_MAX_CHARS = 512_000;

interface ParseCacheEntry {
  html: string;
  /** Characters held by this entry (key + html) — the char budget unit. */
  cost: number;
}

const parseCache = new Map<string, ParseCacheEntry>();
let parseCacheChars = 0;

/** Drop least-recently-used entries until both budgets fit again. */
function evictParseCache(): void {
  for (const [key, entry] of parseCache) {
    if (parseCache.size <= PARSE_CACHE_MAX_ENTRIES && parseCacheChars <= PARSE_CACHE_MAX_CHARS) break;
    parseCache.delete(key);
    parseCacheChars -= entry.cost;
  }
}

/**
 * Parse + sanitize markdown, memoized across component instances. The
 * returned HTML is byte-identical to a direct `marked.parse` +
 * `DOMPurify.sanitize` run — the cache only skips work that would have
 * produced the very same string.
 */
function renderMarkdown(text: string): string {
  const key = `${PARSE_CACHE_VERSION}|${text}`;
  const hit = parseCache.get(key);
  if (hit) {
    // LRU touch: re-insert so the entry counts as the most recently used.
    parseCache.delete(key);
    parseCache.set(key, hit);
    return hit.html;
  }
  const html = DOMPurify.sanitize(marked.parse(text, { async: false }) as string, SANITIZE_CONFIG);
  const cost = key.length + html.length;
  // A single entry larger than the whole budget is never cached — it would
  // evict everything else and still not fit.
  if (cost <= PARSE_CACHE_MAX_CHARS) {
    parseCache.set(key, { html, cost });
    parseCacheChars += cost;
    evictParseCache();
  }
  return html;
}

// Copy helper: prefer the async Clipboard API; fall back to a hidden textarea
// for webview contexts where the API is unavailable.
export function copyText(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(text);
  }
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand("copy");
  } finally {
    document.body.removeChild(ta);
  }
  return Promise.resolve();
}

// Links open in the system browser via the host (VSCode webviews cannot
// navigate themselves). Intercept clicks here.

// UI-audit 4.3: the message-level actions (copy / regenerate / remember) no
// longer ride the text end — the parent renders ONE hover/focus action bar
// per message. Markdown keeps only the code-block copy button and the
// streaming caret appended to the last element.
export interface MarkdownProps {
  text: string;
  /** Streaming tail: append a thin caret at the text end ("still writing"). */
  streamCaret?: boolean;
}

function MarkdownImpl({ text, streamCaret = false }: MarkdownProps) {
  const send = useChat((s) => s.send);
  const ref = useRef<HTMLDivElement>(null);
  // Throttled text: during streaming the block grows every ~80ms; parse the
  // rendered content at the tier's cadence instead. Completed blocks (text
  // stable for the throttle window) always converge to the final content.
  const [renderText, setRenderText] = useState(text);
  const lastSet = useRef(Date.now());
  // `pending` = renderText is behind `text` and a trailing timer is armed.
  const pending = useRef(false);
  // The trailing timer must always paint the NEWEST text, not the text of the
  // effect run that armed it (see the re-arm note below).
  const latestText = useRef(text);
  latestText.current = text;
  useEffect(() => {
    const throttle = PARSE_THROTTLE_MS(text.length);
    if (throttle === 0) {
      pending.current = false;
      setRenderText(text);
      return;
    }
    const elapsed = Date.now() - lastSet.current;
    if (elapsed >= throttle) {
      pending.current = false;
      lastSet.current = Date.now();
      setRenderText(text);
      return;
    }
    // Re-arm a trailing timer on EVERY update. The previous implementation
    // armed it once and early-returned while `pending` was true — but React
    // runs this effect's cleanup (clearTimeout) before the next run, so after
    // a chunk arrived inside the window no timer was left; when the stream
    // then stopped, the final text never rendered (the tail looked cut off
    // while copy, which reads block.text, was complete). Re-arming keeps the
    // cadence (the next run re-schedules against `lastSet`) and guarantees the
    // last update converges.
    pending.current = true;
    const timer = window.setTimeout(() => {
      pending.current = false;
      lastSet.current = Date.now();
      setRenderText(latestText.current);
    }, throttle - elapsed);
    return () => window.clearTimeout(timer);
  }, [text]);
  // Converge on unmount: never leave a stale throttled render behind.
  useEffect(() => {
    return () => {
      if (pending.current) setRenderText(latestText.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 仅在卸载时提交最后一次节流渲染，刻意只挂载一次
  }, []);
  // Cached parse: the HTML for a given source never changes, so repeated
  // renders of the same text (and other blocks carrying the same text)
  // reuse the sanitized HTML instead of re-running marked + DOMPurify +
  // hljs.
  const html = useMemo(() => renderMarkdown(renderText), [renderText]);

  // Fenced code blocks get a copy button. The HTML is set via
  // dangerouslySetInnerHTML (no React handlers), so we wrap each <pre> in a
  // .code-block and pin the button to its corner — that way the button stays
  // put while the <pre> scrolls. The wrapper injection only processes pres
  // that are not yet wrapped (the guard prevents duplicates after React
  // re-sets innerHTML during streaming).
  // Trailing action icons are appended INLINE to the last element of the
  // markdown so they follow the text end (no overlay, no extra row).
  // Idempotent ensure: EVERY render re-checks (one cheap querySelector) —
  // React rewrites innerHTML whenever the html STRING differs and wipes the
  // injected icons, and an html-only deps effect misses renders where the
  // string stayed identical after such a wipe (icons vanished after
  // streaming). Per-render ensure guarantees they come back.
  const ensureInjected = () => {
    const root = ref.current;
    if (!root) return;
    root.querySelectorAll("pre").forEach((pre) => {
      if (pre.parentElement?.classList.contains("code-block")) return;
      const wrap = document.createElement("div");
      wrap.className = "code-block";
      pre.parentNode?.insertBefore(wrap, pre);
      wrap.appendChild(pre);

      // Language label from marked's `language-xxx` class on the <code>.
      const code = pre.querySelector("code");
      const lang = code?.className.match(/language-([\w+-]+)/)?.[1];
      if (lang) {
        const label = document.createElement("span");
        label.className = "code-lang";
        label.textContent = lang;
        wrap.appendChild(label);
        wrap.classList.add("has-lang");
      }

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "copy-btn";
      btn.setAttribute("aria-label", t("复制代码"));
      btn.textContent = t("复制");
      btn.dataset.role = "copy-code";
      wrap.appendChild(btn);
    });

    // Pseudo code-blocks: instead of a fenced block the model sometimes wraps
    // EVERY line in single backticks — each line renders as an inline-code
    // pill, which reads as a per-line background stripe. Detect those
    // paragraphs (a <p> made only of code + <br>, or a run of ≥2 consecutive
    // single-code <p>s) and tag them `.code-lines`; styles.css strips the
    // pill treatment so they render as plain mono lines. Idempotent.
    const lineCodeCount = (el: Element): number => {
      if (el.tagName !== "P") return -1;
      let codes = 0;
      for (const n of Array.from(el.childNodes)) {
        if (n.nodeType === 1) {
          const tag = (n as Element).tagName;
          if (tag === "CODE") codes++;
          else if (tag !== "BR") return -1;
        } else if ((n.textContent ?? "").trim() !== "") {
          return -1;
        }
      }
      return codes;
    };
    let run: HTMLElement[] = [];
    const flushRun = () => {
      if (run.length >= 2) for (const p of run) p.classList.add("code-lines");
      run = [];
    };
    for (const el of Array.from(root.children)) {
      const codes = lineCodeCount(el);
      if (codes >= 1) {
        run.push(el as HTMLElement);
        // A single <p> of several backtick-wrapped lines is self-evidently a
        // code block — no run needed.
        if (codes >= 2) el.classList.add("code-lines");
      } else {
        flushRun();
      }
    }
    flushRun();

    // Wide GFM tables must scroll horizontally on a narrow panel instead of
    // stretching the whole layout (same idempotent wrap pattern as pres).
    root.querySelectorAll("table").forEach((table) => {
      if (table.parentElement?.classList.contains("table-scroll")) return;
      const wrap = document.createElement("div");
      wrap.className = "table-scroll";
      table.parentNode?.insertBefore(wrap, table);
      wrap.appendChild(table);
    });

    if (streamCaret) {
      const last = root.lastElementChild;
      if (last && !last.querySelector(":scope > .stream-caret")) {
        const caret = document.createElement("span");
        caret.className = "stream-caret";
        last.appendChild(caret);
      }
    } else {
      root.querySelectorAll(".stream-caret").forEach((el) => el.remove());
    }
  };

  useEffect(ensureInjected);

  // P1-7: render ```mermaid placeholders. The sanitized html carries each
  // fence as `.mermaid-block[data-state=pending]` whose inner code block is
  // both the source carrier and the fallback view. A source that changed
  // within the last 350ms is NOT rendered yet (streaming rewrites innerHTML
  // at the parse throttle's cadence; rendering a half-written diagram would
  // mostly fail to parse and burn CPU) — the debounce converges once the
  // stream settles. Completed sources hit the promise cache and swap in
  // synchronously-ish, so React's innerHTML rewrites don't re-run mermaid.
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const blocks = root.querySelectorAll<HTMLElement>(".mermaid-block[data-state='pending']");
    if (blocks.length === 0) return;
    const themeKey = document.documentElement.classList.contains("dark") ? "d" : "l";
    const timers: number[] = [];
    const apply = (el: HTMLElement, key: string, source: string): void => {
      let cached = mermaidCache.get(key);
      if (!cached) {
        cached = (async () => {
          const mermaid = await loadMermaid();
          const { svg } = await mermaid.render(`mmd-${++mermaidSeq}`, source);
          return DOMPurify.sanitize(svg, MERMAID_SANITIZE);
        })();
        mermaidCache.set(key, cached);
        if (mermaidCache.size > MERMAID_CACHE_MAX) {
          const oldest = mermaidCache.keys().next().value;
          if (oldest !== undefined) mermaidCache.delete(oldest);
        }
      }
      void cached
        .then((svg) => {
          // React may have rewritten innerHTML (or the component unmounted)
          // while the render ran — only touch a still-pending live node.
          if (!el.isConnected || el.dataset.state !== "pending") return;
          el.innerHTML = svg;
          el.dataset.state = "done";
        })
        .catch(() => {
          if (!el.isConnected || el.dataset.state !== "pending") return;
          el.dataset.state = "error"; // keep the code block: plain-text fallback
        });
    };
    blocks.forEach((el) => {
      const source = el.querySelector("code")?.textContent ?? "";
      if (!source.trim()) return;
      const key = `${themeKey}\0${source}`;
      if (mermaidCache.has(key)) {
        apply(el, key, source);
        return;
      }
      const timer = window.setTimeout(() => apply(el, key, source), 350);
      timers.push(timer);
    });
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [html]);

  // Copy feedback timers are tracked per button: re-clicking the same button
  // resets its own countdown instead of stranding an earlier reset, and
  // unmount clears every pending timer so a detached node is never written.
  const copyResetTimers = useRef<Map<HTMLElement, number>>(new Map());
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const resetCopyLabel = (btn: HTMLElement) => {
      const previous = copyResetTimers.current.get(btn);
      if (previous !== undefined) window.clearTimeout(previous);
      const timer = window.setTimeout(() => {
        copyResetTimers.current.delete(btn);
        if (btn.isConnected) btn.textContent = t("复制");
      }, 1500);
      copyResetTimers.current.set(btn, timer);
    };
    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const btn = target.closest<HTMLElement>("button[data-role='copy-code']");
      if (!btn) return;
      const code = btn.parentElement?.querySelector("pre code")?.textContent ?? "";
      copyText(code).then(
        () => {
          if (!btn.isConnected) return;
          btn.textContent = t("已复制");
          resetCopyLabel(btn);
        },
        () => {
          if (!btn.isConnected) return;
          btn.textContent = t("失败");
          resetCopyLabel(btn);
        },
      );
    };
    root.addEventListener("click", onClick);
    return () => {
      root.removeEventListener("click", onClick);
      for (const timer of copyResetTimers.current.values()) window.clearTimeout(timer);
      copyResetTimers.current.clear();
    };
  }, []);

  // MutationObserver guard: React rewrites dangerouslySetInnerHTML whenever
  // the html string differs, wiping the injected caret; the per-render
  // ensure misses wipes that land between renders (React.memo(BlockView)
  // skips re-renders, so no effect runs to re-inject). Observe the container
  // and re-inject on any childList wipe — the ensure is idempotent so this
  // converges instead of looping.
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const observer = new MutationObserver(() => {
      if (streamCaret && !root.querySelector(".stream-caret")) ensureInjected();
    });
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [streamCaret]);

  return (
    <div
      ref={ref}
      className="md"
      onClick={(e) => {
        const anchor = (e.target as HTMLElement).closest("a");
        if (!anchor) return;
        e.preventDefault();
        const href = anchor.getAttribute("href");
        if (href && /^https?:\/\//.test(href)) send({ type: "openExternal", uri: href });
      }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/**
 * P2-3 memo: the transcript re-renders on every store update (token usage
 * refresh, toasts, streaming patches) while most markdown blocks are
 * untouched. `text` and `streamCaret` are primitives, so the comparison is
 * exact — an unchanged block skips the render entirely (no parse, no DOM
 * write, no injection pass). The comparator folds `streamCaret: undefined`
 * and `streamCaret: false` together: both render identically.
 */
export const Markdown = memo(MarkdownImpl, (a, b) =>
  a.text === b.text && (a.streamCaret ?? false) === (b.streamCaret ?? false),
);