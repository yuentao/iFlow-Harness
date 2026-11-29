/**
 * Base-URL normalization shared by the host URL builders and the provider
 * preset matcher. Pure strings, no Node / VSCode imports.
 *
 * There are deliberate differences between callers: preset matching folds
 * case and NEVER invents a scheme; the direct `node:http(s)` callers add an
 * https scheme for scheme-less user input; credential validation only trims.
 * Those differences are expressed by composing these small functions, not by
 * forcing every caller into one behavior.
 */
/** Trim whitespace and strip trailing slashes — common to every caller. */
export function normalizeBaseUrl(value: string): string {
  return value.trim().replace(/\/+$/, "");
}

/**
 * Default to https for scheme-less host names. The direct `node:http(s)`
 * callers need this: without it a proxy patch throws "Invalid URL protocol".
 * Preset matching deliberately does NOT call this function.
 */
export function ensureHttpScheme(value: string): string {
  return /^https?:\/\//i.test(value) ? value : `https://${value}`;
}

/** Idempotent path suffix append (e.g. `/models`, `/chat/completions`). */
export function withPathSuffix(value: string, suffix: string): string {
  return value.endsWith(suffix) ? value : `${value}${suffix}`;
}
