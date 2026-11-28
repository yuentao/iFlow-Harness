/**
 * Credential-shaped value redaction, shared by transcript export
 * (`shared/export.ts`) and the ACP wire-log (`src/panel/wire-log.ts`).
 * The two used identical private regexes; keeping one constant prevents the
 * classic drift where fixing one leaves the other leaking `sk-` keys to disk.
 */
export const SECRET_RE = /\b(sk-(?:ant-)?[A-Za-z0-9_-]{16,})\b/g;
export const REDACTED_MARKER = "«redacted»";

/** Replace credential-shaped substrings with a fixed marker. */
export function redactSecrets(text: string): string {
  return text.replace(SECRET_RE, REDACTED_MARKER);
}
