/**
 * Shared "disable thinking" completion factory for INTERNAL pure-text tasks.
 *
 * Every internal prompt (enhance, AI titles/followups, memory extraction &
 * curation, asset drafts, model metadata, knowledge prompts, index generation)
 * funnels through `createInternalCompletion` instead of calling
 * `streamChatCompletion` directly. Reasoned 2026-11-29 against the active
 * SenseTime-style gateway: it answers 200 with ZERO body to
 * `chat_template_kwargs.enable_thinking=false`, while
 * `thinking:{type:"disabled"}` is the only shape that returns the body
 * (measured 6/6 cards adopted, 1 request, 8.2s vs baseline 0/6, 7 requests).
 *
 * The shape chain is walked only until one shape returns a real body, and the
 * winning shape is latched process-wide by `baseUrl\0model`. All factories
 * created for the same endpoint therefore share one verdict: no gateway is
 * re-probed by the second caller. A 4xx ("field unknown") or a reasoning-only
 * 200 ("field understood but useless") advances to the next shape; transport
 * failures / timeouts are inconclusive and keep the current shape.
 *
 * `salvageFromReasoning` is OPT-IN and defaults to false. Only tasks that
 * expect a structured JSON envelope (index generation) turn it on — a prose
 * task must never promote a JSON fragment out of the thinking channel into
 * its answer.
 */

import { streamChatCompletion, type CompletionResult, type ThinkingMode } from "./complete.js";
import type { ActiveEndpoint } from "./models-query.js";
import { normalizeBaseUrl } from "../../shared/url.js";

/** Shape #1 (default): the spelling the SenseTime-style gateway needs. */
export const THINKING_DISABLED_EXTRA_BODY: Record<string, unknown> = {
  thinking: { type: "disabled" },
};
/** Shape #2 (fallback): the vLLM/Qwen spelling. */
export const DISABLE_THINKING_EXTRA_BODY: Record<string, unknown> = {
  chat_template_kwargs: { enable_thinking: false },
};

const THINKING_DISABLE_SHAPES: ReadonlyArray<{
  mode: ThinkingMode;
  extraBody: Record<string, unknown> | null;
}> = [
  { mode: "thinking-disabled", extraBody: THINKING_DISABLED_EXTRA_BODY },
  { mode: "chat-template", extraBody: DISABLE_THINKING_EXTRA_BODY },
  { mode: "none", extraBody: null },
];

/**
 * Process-wide shape latch: `baseUrl\0model` → the shape that actually
 * produced a body (or the last one tried if none did). Shared by every
 * factory created for the same endpoint, so a large index build never
 * re-probes a gateway whose accepted shape is already known.
 */
const thinkingShapeLatch = new Map<string, ThinkingMode>();

export type { ThinkingMode };

function withThinkingDiagnostics(
  result: CompletionResult,
  mode: ThinkingMode,
): CompletionResult {
  // "none" means no disable-thinking field was sent; any non-default shape
  // implies a fallback happened (now, or on an earlier latched call).
  const fallback = mode !== "thinking-disabled";
  return {
    ...result,
    reasoningDisabled: mode !== "none",
    reasoningDisableFallback: fallback,
    thinkingMode: mode,
    thinkingShapeFallback: fallback,
  };
}

export interface InternalCompletionOptions {
  /**
   * Ask the gateway to skip reasoning. Defaults to true for every internal
   * task; set to false for a call site that explicitly opts out (its request
   * body is then byte-for-byte the historical `{model,messages,stream}`).
   */
  disableThinking?: boolean;
  /**
   * Promote a JSON envelope out of `delta.reasoning` on a clean stream end.
   * Defaults to false — prose tasks must keep returning an empty body when a
   * thinking-only response carries a JSON-looking fragment. Index generation
   * turns this on because a JSON envelope in the reasoning channel is a valid
   * answer there.
   */
  salvageFromReasoning?: boolean;
}

/** Per-call options. `signal` is the caller's cancel hook (enhance etc.). */
export interface InternalCompletionCallOptions {
  timeoutMs: number;
  idleMs: number;
  signal?: { aborted: boolean; onAbort?: (cancel: () => void) => void };
}

export type InternalCompletion = (
  prompt: string,
  opts: InternalCompletionCallOptions,
) => Promise<CompletionResult>;

/**
 * Build a one-shot direct-gateway completion bound to `endpoint` + `model`.
 * Use the returned function for every internal prompt of that turn; the
 * endpoint+model latch is process-wide, not per factory instance.
 */
export function createInternalCompletion(
  endpoint: ActiveEndpoint,
  model: string,
  options: InternalCompletionOptions = {},
): InternalCompletion {
  const disableThinking = options.disableThinking ?? true;
  const salvageFromReasoning = options.salvageFromReasoning ?? false;
  const latchKey = `${normalizeBaseUrl(endpoint.baseUrl)}\u0000${model}`;
  return (prompt, opts) => {
    // Explicit opt-out: identical request body AND identical result shape —
    // no shape probe, no latch write, no diagnostic fields.
    if (!disableThinking) {
      return streamChatCompletion(endpoint, model, prompt, {
        ...opts,
        ...(salvageFromReasoning ? { salvageFromReasoning: true } : {}),
      });
    }
    return (async () => {
      const latched = thinkingShapeLatch.get(latchKey);
      const found = latched ? THINKING_DISABLE_SHAPES.findIndex((s) => s.mode === latched) : 0;
      const start = found >= 0 ? found : 0;
      let last: CompletionResult | undefined;
      for (let i = start; i < THINKING_DISABLE_SHAPES.length; i++) {
        const shape = THINKING_DISABLE_SHAPES[i]!;
        const result = await streamChatCompletion(endpoint, model, prompt, {
          ...opts,
          ...(shape.extraBody ? { extraBody: shape.extraBody } : {}),
          ...(salvageFromReasoning ? { salvageFromReasoning: true } : {}),
        });
        last = result;
        const status = result.httpStatus;
        // A 4xx means "field unknown"; a reasoning-only 200 (empty-content)
        // means "field understood but useless". Both move to the next shape.
        // Transport failures / timeouts are inconclusive — keep this shape.
        const rejected = status !== undefined && status >= 400 && status < 500;
        const unusable = result.reason === "empty-content";
        if (!rejected && !unusable) {
          // Only a real body proves the shape usable; latch that verdict.
          if (result.text.trim()) thinkingShapeLatch.set(latchKey, shape.mode);
          return withThinkingDiagnostics(result, shape.mode);
        }
      }
      // Every shape was rejected or reasoning-only. Latch the last shape so
      // later batches do not re-walk the chain, and surface the final failure.
      const finalShape = THINKING_DISABLE_SHAPES[THINKING_DISABLE_SHAPES.length - 1]!;
      thinkingShapeLatch.set(latchKey, finalShape.mode);
      return withThinkingDiagnostics(last!, finalShape.mode);
    })();
  };
}
