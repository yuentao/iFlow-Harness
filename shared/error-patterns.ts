/**
 * Single source of truth for gateway error text patterns.
 *
 * `src/acp/jsonrpc.ts` (host-side auto-recovery classifier) and
 * `shared/error-advice.ts` (webview toast advice) used to carry private
 * copies of the overflow / rate-limit regexes. The JSON-RPC copies are the
 * authoritative, broader phrasings (wire behavior probed with CLI 0.5.19);
 * the advice module only kept a hand-trimmed subset, which silently drifted.
 * This module is plain RegExp construction with no imports at all, so both
 * consumers can use it without pulling Node `util` into the webview bundle.
 */
export const CONTEXT_OVERFLOW_RE = new RegExp(
  [
    "content\\s+length\\s+exceed", // iFlow openai adapter
    "exceeds?\\s+llm\\s+limit", // same message, other word orders
    "exceeded\\s+the\\s+model'?s?\\s+context\\s+length", // CLI contextWindowExceeded
    "maximum\\s+context\\s+length", // OpenAI
    "context[_\\s-]?(length|window|limit)[_\\s-]?(is\\s+)?(exceeded?|too\\s+long|is\\s+full|overflow)",
    "prompt\\s+is\\s+too\\s+long", // Anthropic-style
    "input\\s+(is\\s+)?too\\s+long",
    "too\\s+many\\s+(input\\s+)?tokens",
    "status:\\s*413", // transport-level body-size rejection
    "上下文(长度)?(超出|超限|过长|已满)", // Chinese gateway phrasing
    "输入(长度)?(超出|超限|过长)",
  ].join("|"),
  "i",
);

export const RATE_LIMIT_RE = new RegExp(
  [
    "rate[_\\s-]?limit", // rate limit / rate_limit / ratelimit
    "\\b429\\b", // HTTP 429 in message text
    "status:?\\s*429", // transport-level phrasing
    "too\\s+many\\s+requests",
    "quota\\s+(exceeded|exhausted|has\\s+been\\s+exhausted)",
    "限流",
    "速率限制",
    "请求过于频繁",
    "请求太快",
    "稍后再?试",
    "稍后重试",
  ].join("|"),
  "i",
);
