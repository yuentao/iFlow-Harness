import * as http from "node:http";
import * as https from "node:https";
import { errorMessage } from "./jsonrpc.js";
import { ensureHttpScheme, normalizeBaseUrl, withPathSuffix } from "../../shared/url.js";
import { normalizeModelOutput } from "../../shared/reasoning-salvage.js";
import type { ActiveEndpoint } from "./models-query.js";

/** Which disable-thinking request shape answered an internal completion. */
export type ThinkingMode = "thinking-disabled" | "chat-template" | "none";

/** Result of one direct gateway completion. */
export interface CompletionResult {
  /** Accumulated assistant text (partial when reason is timeout/stalled; empty
   * when reason is empty-content — reasoning deltas are never the answer). */
  text: string;
  /** Why the stream ended: a clean stop, the wall-clock ceiling, a stalled
   * stream, a transport/HTTP failure, an external cancel (user dismissed
   * the enhancement — never salvage a cancelled partial), or a stream that
   * ended with SSE data but zero `content` (thinking-only model output —
   * never promote reasoning text to the answer). */
  reason: "complete" | "timeout" | "stalled" | "failed" | "cancelled" | "empty-content";
  /** HTTP status code, set ONLY for a non-2xx gateway response. Lets the
   * index adapter tell an unsupported-parameter 4xx apart from a transport
   * failure. Absent on 2xx/transport paths so existing callers' exact result
   * assertions stay valid. */
  httpStatus?: number;
  /** Characters accumulated from the thinking channel (`delta.reasoning` /
   * `delta.reasoning_content`). Populated ONLY for callers that opt into
   * `salvageFromReasoning` — default callers never read reasoning, so their
   * result stays field-for-field identical to the historical shape. Lets the
   * index adapter tell "reasoning filled the output but no body arrived"
   * (unsplittable) apart from a genuinely empty/slow gateway (retryable). */
  readonly reasoningChars?: number;
  /** Diagnostic marker from the index adapter: which disable-thinking request
   * shape actually answered this call. Absent for callers below the adapter. */
  readonly thinkingMode?: ThinkingMode;
  /** Diagnostic marker from the index adapter: this endpoint+model needed a
   * shape fallback (i.e. the default shape was rejected or produced no body),
   * either on this call or on an earlier latched call. Absent below the adapter. */
  readonly thinkingShapeFallback?: boolean;
  /** Diagnostic marker from the index adapter: whether this completion was
   * sent with a "disable thinking" extra body. */
  reasoningDisabled?: boolean;
  /** Diagnostic marker from the index adapter: a disable-thinking attempt was
   * rejected (4xx) or produced only reasoning, so the call was transparently
   * retried once without the extra field. */
  reasoningDisableFallback?: boolean;
  /** Present ONLY when `salvageFromReasoning` was enabled and the returned
   * text was recovered from a JSON candidate inside the reasoning stream.
   * Absent on every default (switch-off) result so existing callers' exact
   * result assertions stay valid. */
  salvagedFromReasoning?: boolean;
}

export interface CompletionOptions {
  /** Hard wall-clock ceiling for the whole turn. 0 = no ceiling (the turn
   * runs until the gateway finishes — `iflow.memoryExtractTimeoutSeconds` /
   * `iflow.nextStepTimeoutSeconds` expose that as 「不限制」). */
  timeoutMs: number;
  /** Abort when the SSE stream produced nothing for this long. 0 = no
   * watchdog (the stream may stay silent indefinitely). */
  idleMs: number;
  /** External abort (panel disposal / user cancel). `onAbort` registers a
   * synchronous cancel hook so a user-initiated cancel settles the promise
   * immediately (the panel releases its internal-prompt lane in the same
   * tick — re-clicking enhance right after a cancel is not busy-rejected);
   * signals without the hook fall back to a 500ms poll. */
  signal?: { aborted: boolean; onAbort?: (cancel: () => void) => void };
  /**
   * Extra top-level JSON fields merged into the request body. Nested plain
   * objects are deep-merged; the caller's values win over the defaults
   * (`model`/`messages`/`stream`). Used by the index adapter to ask the
   * gateway to disable reasoning. Omitted by every existing caller → the
   * emitted body is byte-for-byte the historical `{model,messages,stream}`.
   */
  extraBody?: Record<string, unknown>;
  /**
   * Opt in to reasoning salvage for a clean stream end. Default false: the
   * body is returned verbatim and reasoning deltas are ignored entirely.
   * When true, a `<thinking>`-style prefix is stripped from the body; if the
   * body is then empty, the last balanced JSON object in the reasoning
   * stream is promoted to the answer (see `applyReasoningSalvage`). The
   * caller still applies its own strict envelope validation to `text`.
   */
  salvageFromReasoning?: boolean;
}

/** Plain-object guard for the extraBody deep merge (arrays are replaced). */
function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Deep-merge `extra` onto `base` without mutating either. Caller (`extra`)
 * wins on collisions; nested plain objects merge recursively so an adapter
 * can set e.g. `chat_template_kwargs.enable_thinking` while preserving any
 * sibling the base already carried. With `extra` undefined the base object
 * is returned as-is (identity preserved) — the legacy call path.
 */
export function deepMergeExtraBody(
  base: Record<string, unknown>,
  extra: Record<string, unknown> | undefined,
): Record<string, unknown> {
  if (!extra) return base;
  const out: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(extra)) {
    const existing = out[key];
    out[key] = isPlainRecord(existing) && isPlainRecord(value)
      ? deepMergeExtraBody(existing, value)
      : value;
  }
  return out;
}

/** `https://host/v1` → `https://host/v1/chat/completions` (idempotent, trims
 * slashes, defaults to https for scheme-less user-typed baseUrls — mirrors
 * normalizeModelsUrl in models-query.ts). */
export function normalizeCompletionsUrl(baseUrl: string): string {
  return withPathSuffix(ensureHttpScheme(normalizeBaseUrl(baseUrl)), "/chat/completions");
}

/** Mutable reasoning accumulator passed to `parseSseLine` only by callers
 * that opted into salvage. When omitted, reasoning fields are never read. */
export interface ReasoningBuffer {
  value: string;
}

/**
 * Parse one SSE line. Returns the text delta (content only — reasoning
 * deltas count as liveness but never enter the answer), null for a non-data
 * line, or the sentinel "done" for the stream terminator.
 *
 * When `reasoning` is supplied, both thinking-field spellings accumulate
 * into it: `delta.reasoning_content` (DeepSeek/Qwen style) and
 * `delta.reasoning` (SenseTime style). Neither is ever returned as content.
 */
export function parseSseLine(line: string, reasoning?: ReasoningBuffer): string | "done" | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith("data:")) return null;
  const payload = trimmed.slice(5).trim();
  if (!payload) return null;
  if (payload === "[DONE]") return "done";
  try {
    const event = JSON.parse(payload) as {
      choices?: Array<{
        delta?: { content?: unknown; reasoning_content?: unknown; reasoning?: unknown };
      }>;
    };
    const delta = event.choices?.[0]?.delta;
    if (reasoning) {
      // Two gateway spellings for the SAME thinking channel; both are
      // thinking chatter, never the answer. Accumulate in wire order.
      for (const part of [delta?.reasoning, delta?.reasoning_content]) {
        if (typeof part === "string") reasoning.value += part;
      }
    }
    return typeof delta?.content === "string" ? delta.content : "";
  } catch {
    return ""; // malformed keep-alive chunk: liveness only
  }
}

/**
 * Opt-in salvage on a clean stream end. `normalizeModelOutput` keeps a
 * surviving `content` (after stripping thinking blocks) and otherwise
 * extracts the last balanced JSON object from the reasoning stream. A
 * reasoning candidate is promoted only if it parses as JSON: the caller
 * applies a stricter envelope validation to `text` afterwards, and a
 * non-JSON candidate could never pass it, so it must not be returned.
 */
function applyReasoningSalvage(
  content: string,
  reasoning: string,
): { text: string; salvaged: boolean } | null {
  const normalized = normalizeModelOutput(content, reasoning);
  if (normalized.source === "content") return { text: normalized.text, salvaged: false };
  if (normalized.source === "none") return null;
  try {
    JSON.parse(normalized.text);
  } catch {
    return null;
  }
  return { text: normalized.text, salvaged: true };
}

/**
 * One-shot chat completion straight against the OpenAI-compatible endpoint
 * (POST {baseUrl}/chat/completions, stream: true), bypassing the CLI.
 *
 * Fourth-wave root cause (gateway-probed 2026-10-09, AGENTS.md pitfall #26):
 * an internal prompt routed through the CLI carries ~61K tokens of fixed
 * input (system prompt + every tool schema), which pushes thinking models
 * into 180s+ reasoning loops that never produce content — while the very same
 * enhance task, sent directly with a minimal prompt, converged in 60.3s
 * (test/fixtures/probe-gateway-sse.mjs). Enhancement / AI titles are plain
 * text rewrites: they never needed the agent session in the first place.
 *
 * Transport deliberately uses raw node:http(s) like models-query.ts: the VSCode
 * extension host patches global fetch with a proxy agent that throws on SOCKS
 * / scheme-less system proxies (pitfall #2).
 *
 * Salvage semantics: on timeout/stalled the text accumulated so far is
 * returned with the reason set — a slow gateway often has the FULL answer
 * streamed while the turn-stop never arrives. `failed` discards (a transport
 * error's partial is not trustworthy). `empty-content` reports a stream that
 * ended with SSE data (frequently reasoning-only chatter) but zero `content`;
 * the thinking text is NEVER returned as the answer. `salvageFromReasoning`
 * opts a caller into promoting a JSON envelope out of the reasoning stream
 * on a clean end; default callers see byte-identical bodies and results.
 * apiKey only ever enters the Authorization header — never logged.
 */
export async function streamChatCompletion(
  endpoint: ActiveEndpoint,
  model: string,
  prompt: string,
  opts: CompletionOptions,
): Promise<CompletionResult> {
  let url: URL;
  try {
    url = new URL(normalizeCompletionsUrl(endpoint.baseUrl));
  } catch {
    return { text: "", reason: "failed" };
  }
  const body = JSON.stringify(
    deepMergeExtraBody(
      {
        model,
        messages: [{ role: "user", content: prompt }],
        stream: true,
      },
      opts.extraBody,
    ),
  );
  const transport = url.protocol === "http:" ? http : https;
  return new Promise<CompletionResult>((resolve) => {
    let text = "";
    // Filled ONLY when salvage is opted into; otherwise parseSseLine is
    // called without this buffer and reasoning fields are never read.
    const reasoningBuffer: ReasoningBuffer = { value: "" };
    let httpStatus: number | undefined;
    // Any `data:` line counts as liveness — including reasoning-only deltas
    // (which parseSseLine maps to ""). Distinguishing "the stream produced
    // data" from "nothing ever arrived" is what separates a thinking-only
    // answer from a genuinely dead HTTP response.
    let sawSseData = false;
    let settled = false;
    let lastActivity = Date.now();
    let idleTimer: NodeJS.Timeout | null = null;
    let signalTimer: NodeJS.Timeout | null = null;
    /** Stream ended without a timer/cancel: zero `content` is a thinking-only
     * completion when SSE data arrived, otherwise a plain transport failure. */
    const endReason = (): CompletionResult["reason"] =>
      text ? "complete" : sawSseData ? "empty-content" : "failed";
    const finish = (reason: CompletionResult["reason"]) => {
      if (settled) return;
      settled = true;
      if (ceiling) clearTimeout(ceiling);
      if (idleTimer) clearTimeout(idleTimer);
      if (signalTimer) clearTimeout(signalTimer);
      try {
        req.destroy();
      } catch {
        // already dead
      }
      let finalText = text;
      let finalReason = reason;
      let salvaged = false;
      // Salvage applies ONLY to a clean stream end. Timeout/stalled/cancel/
      // failed keep their existing partial-text semantics untouched.
      if (opts.salvageFromReasoning && (reason === "complete" || reason === "empty-content")) {
        const recovered = applyReasoningSalvage(text, reasoningBuffer.value);
        if (recovered) {
          finalText = recovered.text;
          finalReason = "complete";
          salvaged = recovered.salvaged;
        } else {
          // Thinking prefix stripped to empty and no JSON candidate in
          // reasoning: same empty-content verdict as a default caller.
          finalText = "";
          finalReason = "empty-content";
        }
      }
      resolve({
        text: finalText,
        reason: finalReason,
        ...(httpStatus !== undefined ? { httpStatus } : {}),
        ...(salvaged ? { salvagedFromReasoning: true } : {}),
        ...(opts.salvageFromReasoning ? { reasoningChars: reasoningBuffer.value.length } : {}),
      });
    };
    const req = transport.request(
      url,
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${endpoint.apiKey}`,
          "content-length": Buffer.byteLength(body),
        },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        if (status < 200 || status >= 300) {
          // Remember the status so a caller can tell an unsupported-parameter
          // 4xx from a transport failure (both surface as reason "failed").
          httpStatus = status;
          res.resume();
          finish("failed");
          return;
        }
        res.setEncoding("utf8");
        let buf = "";
        res.on("data", (chunk: string) => {
          lastActivity = Date.now();
          buf += chunk;
          let idx;
          while ((idx = buf.indexOf("\n")) >= 0) {
            const line = buf.slice(0, idx);
            buf = buf.slice(idx + 1);
            const parsed = parseSseLine(line, opts.salvageFromReasoning ? reasoningBuffer : undefined);
            // Reasoning deltas / malformed keep-alives parse to "" — still
            // SSE data, and still proof that the gateway was alive.
            if (parsed !== null) sawSseData = true;
            if (parsed === "done") {
              finish(endReason());
              return;
            }
            if (parsed) text += parsed;
          }
        });
        res.on("end", () => finish(endReason()));
        res.on("error", () => finish(endReason()));
      },
    );
    // Both guards are opt-out: 0 means "no ceiling" / "no watchdog". They
    // MUST NOT be installed with a 0 delay — `setTimeout(fn, 0)` fires on the
    // next tick, which would turn 「不限制」 into 「立即超时」.
    const ceiling = opts.timeoutMs > 0 ? setTimeout(() => finish("timeout"), opts.timeoutMs) : null;
    // Idle watchdog: SSE keep-alives and reasoning deltas both refresh the
    // stamp; total silence past the window means the stream wedged.
    const tick = () => {
      if (settled) return;
      if (Date.now() - lastActivity >= opts.idleMs) {
        finish("stalled");
        return;
      }
      idleTimer = setTimeout(tick, Math.max(250, Math.floor(opts.idleMs / 4)));
    };
    if (opts.idleMs > 0) idleTimer = setTimeout(tick, opts.idleMs);
    // Cancel path: with an onAbort hook the caller gets a synchronous
    // teardown (immediate settle + socket destroy); the 500ms poll stays as
    // the fallback for plain signals — a dismissed enhancement tears the
    // gateway connection down within 500ms either way.
    if (opts.signal) {
      opts.signal.onAbort?.(() => finish("cancelled"));
      const pollSignal = () => {
        if (settled) return;
        if (opts.signal?.aborted) {
          finish("cancelled");
          return;
        }
        signalTimer = setTimeout(pollSignal, 500);
      };
      signalTimer = setTimeout(pollSignal, 500);
    }
    req.on("error", (error) => {
      // A destroy() from finish() surfaces here too — settled guards it.
      if (!settled && errorMessage(error).includes("socket hang up") && text) {
        finish("complete");
        return;
      }
      finish(endReason());
    });
    req.write(body);
    req.end();
  });
}
