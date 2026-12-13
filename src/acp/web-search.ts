import * as http from "node:http";
import * as https from "node:https";
import * as dns from "node:dns/promises";
import * as net from "node:net";
import { decodeResponseText, extractHtmlText } from "../../shared/context-source.js";

/**
 * Host-side web search for the 「联网补充模型数据」 flow.
 *
 * Why not the CLI's own `web_search` tool: the bundled CLI only exposes it
 * when `getSearchApiKey()` is truthy (bundle: `getFunctionDeclarations`
 * filters `web_search`/`web_fetch` out otherwise) — and the bundled build
 * carries no search backend for third-party gateway keys (probed 2026-10-23:
 * `~/.iflow/settings.json` has `searchApiKey: ""`, so the tool is not even in
 * the tool list, and the bundle has no bing/ddg fallback). Running the
 * metadata task on a CLI agent session therefore burned a full agent turn
 * (measured: 56,287 input tokens for a trivial prompt — 39,992 of them the
 * system prompt + project memory, 12,160 the tool schemas) and still returned
 * nothing.
 *
 * So the panel searches itself and hands the snippets to a plain completion
 * (`streamChatCompletion`): no system prompt, no tool schemas, no project
 * memory — a few thousand tokens instead of 56k.
 *
 * Transport is raw node:http(s) like models-query.ts: the VSCode extension
 * host patches global fetch with a proxy agent that throws on SOCKS /
 * scheme-less system proxies (pitfall #2).
 */

export interface WebSearchHit {
  title: string;
  url: string;
  snippet: string;
}

export interface WebSearchOptions {
  /** Per-engine / per-page ceiling. */
  timeoutMs?: number;
  /** Max hits per engine. */
  limit?: number;
  /** Per-snippet character cap. */
  snippetChars?: number;
}

const DEFAULT_TIMEOUT_MS = 8_000;
const DEFAULT_LIMIT = 4;
const DEFAULT_SNIPPET_CHARS = 320;
const MAX_REDIRECTS = 3;
/** Byte cap per fetched page (a pricing page is far below this). */
const MAX_PAGE_BYTES = 2_000_000;

/** Module-level result cache: 5 minutes TTL, 100 entries (LRU eviction). */
const CACHE_TTL_MS = 5 * 60_000;
const CACHE_MAX_ENTRIES = 100;
/** Backoff ladder for 429/503. At most RETRY_BACKOFF_MS.length retries. */
const RETRY_BACKOFF_MS = [1_000, 3_000];
/** Upper bound for the SSRF DNS pre-check; a timeout fails open because the
 * real socket connect would fail too. */
const DNS_CHECK_TIMEOUT_MS = 2_000;

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  "#39": "'",
  "#x27": "'",
  "#x2f": "/",
  "#47": "/",
};

/** Decode the handful of entities a search result page actually contains. */
export function decodeHtmlEntities(text: string): string {
  return text.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, entity: string) => {
    const known = ENTITIES[entity.toLowerCase()];
    if (known !== undefined) return known;
    const decimal = /^#(\d+)$/.exec(entity);
    const hex = /^#x([0-9a-f]+)$/i.exec(entity);
    const code = decimal ? Number.parseInt(decimal[1]!, 10) : hex ? Number.parseInt(hex[1]!, 16) : NaN;
    if (!Number.isFinite(code) || code < 0 || code > 0x10ffff) return match;
    try {
      return String.fromCodePoint(code);
    } catch {
      return match;
    }
  });
}

function stripTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
}

/**
 * Bing result blocks: `<li class="b_algo">` → title link + caption
 * paragraph. Parsing is pure so it can be pinned by unit tests against a
 * saved fixture instead of a live page.
 */
export function parseBingResults(html: string, limit = DEFAULT_LIMIT, snippetChars = DEFAULT_SNIPPET_CHARS): WebSearchHit[] {
  const hits: WebSearchHit[] = [];
  const blocks = html.split(/class="b_algo"/).slice(1);
  for (const block of blocks) {
    const link = /<h2[^>]*>\s*<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i.exec(block);
    if (!link) continue;
    const url = decodeHtmlEntities(link[1] ?? "");
    const title = stripTags(link[2] ?? "");
    if (!url || !title) continue;
    const caption = /<p[^>]*>([\s\S]*?)<\/p>/i.exec(block);
    const snippet = caption ? stripTags(caption[1] ?? "").slice(0, snippetChars) : "";
    hits.push({ title, url, snippet });
    if (hits.length >= limit) break;
  }
  return hits;
}

/** DuckDuckGo's HTML endpoint: `result__a` links + `result__snippet`. */
export function parseDdgResults(html: string, limit = DEFAULT_LIMIT, snippetChars = DEFAULT_SNIPPET_CHARS): WebSearchHit[] {
  const hits: WebSearchHit[] = [];
  const blocks = html.split(/class="result results_links/).slice(1);
  const sources = blocks.length > 0 ? blocks : html.split(/class="result__a"/).slice(1);
  for (const block of sources) {
    const link = /<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i.exec(block);
    if (!link) continue;
    const rawUrl = decodeHtmlEntities(link[1] ?? "");
    const url = rawUrl.startsWith("//") ? `https:${rawUrl}` : rawUrl;
    const title = stripTags(link[2] ?? "");
    if (!url || !title) continue;
    const snippet = /class="result__snippet"[^>]*>([\s\S]*?)<\/a>/i.exec(block);
    hits.push({
      title,
      url,
      snippet: snippet ? stripTags(snippet[1] ?? "").slice(0, snippetChars) : "",
    });
    if (hits.length >= limit) break;
  }
  return hits;
}

// --- URL key / de-dup / ranking (moved here from panel.ts) ------------------

/** Drop query + hash and lowercase, so equivalent URLs collapse to one key. */
export function urlKey(url: string): string {
  return url.split("#")[0]!.split("?")[0]!.toLowerCase();
}

const DEFAULT_DOC_PATTERN = /pricing|price|价格|定价|计费|费用|上下文|context ?(window|length)|tokens/i;

export interface HitRankOptions {
  /** Model ids / terms looked for in title + snippet (+2 when one matches). */
  keys?: readonly string[];
  /** Vendor registrable domain; a hit on it scores +2 (docs affinity). */
  endpointHost?: string;
  /** Override the default "documentation page" detector (+1). */
  documentation?: RegExp;
}

/**
 * Score a hit: model-id mention +2, documentation/pricing page +1, same
 * registrable domain as the configured endpoint +2. Pure so the panel and
 * the tests share one definition.
 */
export function scoreWebSearchHit(hit: WebSearchHit, opts: HitRankOptions = {}): number {
  let value = 0;
  const keys = (opts.keys ?? []).map((k) => k.toLowerCase()).filter(Boolean);
  if (keys.length > 0) {
    const haystack = `${hit.title} ${hit.snippet}`.toLowerCase();
    if (keys.some((key) => haystack.includes(key))) value += 2;
  }
  if ((opts.documentation ?? DEFAULT_DOC_PATTERN).test(`${hit.title} ${hit.url}`)) value += 1;
  if (opts.endpointHost && urlKey(hit.url).includes(opts.endpointHost)) value += 2;
  return value;
}

/** De-duplicate hits by urlKey, preserving the first occurrence (engine
 * order is therefore the tie-breaker: an earlier engine wins a collision). */
export function dedupeHits(hits: readonly WebSearchHit[]): WebSearchHit[] {
  const seen = new Set<string>();
  const out: WebSearchHit[] = [];
  for (const hit of hits) {
    const key = urlKey(hit.url);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(hit);
  }
  return out;
}

/** Stable score sort (V8's sort is stable): equal scores keep the incoming
 * order, so engine priority survives the ranking. */
export function rankHits(hits: readonly WebSearchHit[], opts: HitRankOptions = {}): WebSearchHit[] {
  return [...hits].sort((a, b) => scoreWebSearchHit(b, opts) - scoreWebSearchHit(a, opts));
}

/** Merge per-engine result groups in engine-priority order and de-duplicate. */
export function mergeSearchHits(groups: readonly (readonly WebSearchHit[])[]): WebSearchHit[] {
  const all: WebSearchHit[] = [];
  for (const group of groups) all.push(...group);
  return dedupeHits(all);
}

// --- SSRF guard -------------------------------------------------------------

/** Reject non-public destinations: loopback, private, link-local, reserved,
 * IPv6 local/mapped-private. Node's WHATWG URL normalizes decimal/hex/octal
 * IPv4 spellings to dotted quads before we see them, so those are covered. */
function isPublicIp(ip: string): boolean {
  const version = net.isIP(ip);
  if (version === 4) {
    const parts = ip.split(".").map(Number);
    const a = parts[0] ?? -1;
    const b = parts[1] ?? -1;
    if (a === 0 || a === 10 || a === 127) return false;
    if (a === 169 && b === 254) return false; // link-local
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && b === 168) return false;
    if (a === 100 && b >= 64 && b <= 127) return false; // CGNAT (RFC 6598)
    if (a === 192 && b === 0) return false; // IETF protocol assignments
    // RFC2544 benchmarking range 198.18.0.0/15 is not publicly routable, but
    // local proxies/TUNs commonly reuse it as a fake-IP range (on this host
    // DNS maps cn.bing.com -> 198.18.1.66). Explicitly allow it so web search
    // keeps working in such environments — this does NOT open up LAN access:
    // loopback/private/link-local/CGNAT/IPv6-local ranges stay rejected below.
    if (a === 198 && (b === 18 || b === 19)) return true; // RFC2544 fake-IP
    if (a >= 224) return false; // multicast / reserved
    return true;
  }
  if (version === 6) {
    const lower = ip.toLowerCase();
    if (lower === "::" || lower === "::1") return false;
    // fe80::/10 link-local and fec0::/10 site-local (deprecated but local).
    if (/^fe[89abcd]/.test(lower)) return false;
    if (/^f[cd]/.test(lower)) return false; // fc00::/7 unique-local
    // ::ffff:a.b.c.d / ::ffff:7f00:1 (IPv4-mapped).
    if (lower.startsWith("::ffff:")) {
      const tail = lower.slice(7);
      const dotted = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(tail);
      if (dotted) return isPublicIp(`${dotted[1]}.${dotted[2]}.${dotted[3]}.${dotted[4]}`);
      const groups = tail.split(":");
      if (groups.length === 2) {
        const hi = Number.parseInt(groups[0] ?? "", 16);
        const lo = Number.parseInt(groups[1] ?? "", 16);
        return isPublicIp(`${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`);
      }
    }
    return true;
  }
  return false;
}

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise<T>((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve(fallback);
    }, ms);
    void promise.then(
      (value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(fallback);
      },
    );
  });
}

/**
 * True only when the URL is http(s) and resolves exclusively to public
 * addresses. Literal private IPs are rejected outright; domain names are
 * resolved via dns.lookup first. A DNS failure/timeout fails open (the real
 * socket connect fails too), which also keeps offline/mocked tests usable.
 */
export async function isPublicUrl(raw: string, budgetMs = DNS_CHECK_TIMEOUT_MS): Promise<boolean> {
  let target: URL;
  try {
    target = new URL(raw);
  } catch {
    return false;
  }
  if (target.protocol !== "http:" && target.protocol !== "https:") return false;
  // URL.hostname keeps IPv6 brackets; strip them for net.isIP.
  const host = target.hostname.replace(/^\[/, "").replace(/\]$/, "");
  const literal = net.isIP(host);
  if (literal) return isPublicIp(host);
  const hostname = host.toLowerCase().replace(/\.$/, "");
  if (!hostname) return false;
  const addresses = await withTimeout(
    dns.lookup(hostname, { all: true }).then((rows) => rows.map((row) => row.address)),
    Math.min(Math.max(1, budgetMs), DNS_CHECK_TIMEOUT_MS),
    [] as string[],
  );
  if (addresses.length === 0) return true; // NXDOMAIN / timeout: cannot connect anyway
  return addresses.every(isPublicIp);
}

// --- TTL + LRU cache with in-flight coalescing ------------------------------

class TtlLruCache<T> {
  private readonly map = new Map<string, { value: T; expiresAt: number }>();

  constructor(
    private readonly ttlMs: number,
    private readonly maxEntries: number,
  ) {}

  get(key: string): T | undefined {
    const entry = this.map.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= Date.now()) {
      this.map.delete(key);
      return undefined;
    }
    // Touch: re-insert to move this entry to the MRU end.
    this.map.delete(key);
    this.map.set(key, entry);
    return entry.value;
  }

  set(key: string, value: T): void {
    this.map.delete(key);
    this.map.set(key, { value, expiresAt: Date.now() + this.ttlMs });
    while (this.map.size > this.maxEntries) {
      const oldest = this.map.keys().next().value;
      if (oldest === undefined) break;
      this.map.delete(oldest);
    }
  }

  clear(): void {
    this.map.clear();
  }
}

const searchCache = new TtlLruCache<WebSearchHit[]>(CACHE_TTL_MS, CACHE_MAX_ENTRIES);
const pageCache = new TtlLruCache<string>(CACHE_TTL_MS, CACHE_MAX_ENTRIES);
const searchInflight = new Map<string, Promise<WebSearchHit[]>>();
const pageInflight = new Map<string, Promise<string>>();

/** Test-only escape hatch: drop all cached values and pending dedup entries.
 * Exported under a `__` name so production code never reaches for it. */
export function __clearWebSearchCacheForTests(): void {
  searchCache.clear();
  pageCache.clear();
  searchInflight.clear();
  pageInflight.clear();
}

function cachedSearch(query: string, opts: WebSearchOptions, key: string): Promise<WebSearchHit[]> {
  const hit = searchCache.get(key);
  if (hit !== undefined) return Promise.resolve(hit);
  const pending = searchInflight.get(key);
  if (pending) return pending;
  const promise = runSearchEngines(query, opts).then(
    (value) => {
      searchCache.set(key, value);
      searchInflight.delete(key);
      return value;
    },
    (error) => {
      searchInflight.delete(key);
      throw error;
    },
  );
  searchInflight.set(key, promise);
  return promise;
}

function cachedPage(url: string, opts: { timeoutMs?: number; maxChars?: number }, key: string): Promise<string> {
  const hit = pageCache.get(key);
  if (hit !== undefined) return Promise.resolve(hit);
  const pending = pageInflight.get(key);
  if (pending) return pending;
  const promise = runFetchPageText(url, opts).then(
    (value) => {
      pageCache.set(key, value);
      pageInflight.delete(key);
      return value;
    },
    (error) => {
      pageInflight.delete(key);
      throw error;
    },
  );
  pageInflight.set(key, promise);
  return promise;
}

// --- HTTP transport: SSRF check + redirect + 429/503 retry ------------------

interface RawResponse {
  status: number;
  headers: http.IncomingHttpHeaders;
  bytes: Buffer;
}

interface FetchResult {
  response: RawResponse | null;
  /** 429/503 seen — the caller may retry within the overall deadline. */
  retryable?: boolean;
  retryAfterMs?: number;
}

function parseRetryAfter(value: string | string[] | undefined): number | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw) return undefined;
  const seconds = Number(raw.trim());
  if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1_000;
  const date = Date.parse(raw);
  if (Number.isFinite(date)) return Math.max(0, date - Date.now());
  return undefined;
}

function delay(ms: number): Promise<void> {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

/** One GET, following redirects. Every hop (including redirects) is checked
 * against the SSRF guard. Retryable statuses are surfaced, not swallowed. */
async function requestOnce(url: string, deadline: number, redirectsLeft: number): Promise<FetchResult> {
  if (!(await isPublicUrl(url, Math.max(1, deadline - Date.now())))) return { response: null };
  let target: URL;
  try {
    target = new URL(url);
  } catch {
    return { response: null };
  }
  if (target.protocol !== "http:" && target.protocol !== "https:") return { response: null };
  const remaining = deadline - Date.now();
  if (remaining <= 0) return { response: null };
  const attemptMs = Math.max(1, remaining);
  const transport = target.protocol === "http:" ? http : https;
  return new Promise<FetchResult>((resolve) => {
    let settled = false;
    const done = (value: FetchResult) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    const req = transport.request(
      target,
      {
        method: "GET",
        headers: {
          "user-agent": USER_AGENT,
          accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "accept-language": "zh-CN,zh;q=0.9,en;q=0.8",
          // identity: some servers gzip by default even unasked, and the raw
          // bytes would decode to binary garbage below.
          "accept-encoding": "identity",
        },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400 && res.headers.location) {
          res.resume();
          if (redirectsLeft <= 0) {
            done({ response: null });
            return;
          }
          let next: string;
          try {
            next = new URL(res.headers.location, target).toString();
          } catch {
            done({ response: null });
            return;
          }
          // Recheck the redirect target (SSRF can hide behind a 302).
          void requestOnce(next, deadline, redirectsLeft - 1).then(done);
          return;
        }
        if (status === 429 || status === 503) {
          res.resume();
          done({ response: null, retryable: true, retryAfterMs: parseRetryAfter(res.headers["retry-after"]) });
          return;
        }
        if (status < 200 || status >= 300) {
          res.resume();
          done({ response: null });
          return;
        }
        const chunks: Buffer[] = [];
        let size = 0;
        res.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size <= MAX_PAGE_BYTES) chunks.push(chunk);
          else res.resume();
        });
        res.on("end", () =>
          done({ response: { status, headers: res.headers, bytes: Buffer.concat(chunks) } }),
        );
        res.on("error", () => done({ response: null }));
      },
    );
    req.setTimeout(attemptMs, () => {
      // Settle before tearing down the socket: destroy() does not reliably
      // emit 'error' on every Node version / socket state, and done() is the
      // only guarantee this promise resolves. done() is idempotent.
      done({ response: null });
      req.destroy();
    });
    req.on("error", () => done({ response: null }));
    req.end();
  });
}

/** GET with SSRF guard, redirect following and 429/503 backoff, bounded by
 * one overall deadline (`timeoutMs`) that includes every retry. */
async function retryableGet(url: string, timeoutMs: number): Promise<RawResponse | null> {
  const deadline = Date.now() + timeoutMs;
  let attempt = 0;
  while (true) {
    const result = await requestOnce(url, deadline, MAX_REDIRECTS);
    if (result.response) return result.response;
    if (!result.retryable || attempt >= RETRY_BACKOFF_MS.length || Date.now() >= deadline) return null;
    const wait = Math.min(result.retryAfterMs ?? RETRY_BACKOFF_MS[attempt]!, Math.max(0, deadline - Date.now()));
    attempt += 1;
    if (wait > 0) await delay(wait);
  }
}

/** One engine/search GET as text. */
async function fetchText(url: string, timeoutMs: number): Promise<string> {
  const response = await retryableGet(url, timeoutMs);
  return response ? response.bytes.toString("utf8") : "";
}

/**
 * Fetch one page and reduce it to plain text. The metadata flow reads the
 * documentation/pricing pages the search found: the context-window and price
 * figures live in the page body (the pricing table is usually far below the
 * fold), not in the search snippet. Returns "" on any failure.
 */
export async function fetchPageText(
  url: string,
  opts: { timeoutMs?: number; maxChars?: number } = {},
): Promise<string> {
  const key = JSON.stringify([url, opts.timeoutMs ?? null, opts.maxChars ?? null]);
  return cachedPage(url, opts, key);
}

async function runFetchPageText(url: string, opts: { timeoutMs?: number; maxChars?: number }): Promise<string> {
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxChars = opts.maxChars ?? 60_000;
  const response = await retryableGet(url, timeoutMs);
  if (!response) return "";
  const contentType = String(response.headers["content-type"] ?? "");
  const decoded = decodeResponseText(response.bytes, contentType);
  const text = contentType.toLowerCase().includes("html") ? extractHtmlText(decoded) : decoded;
  return text.slice(0, maxChars);
}

// --- Engine registry + parallel aggregation --------------------------------

interface SearchEngine {
  name: string;
  buildUrl(query: string): string;
  parse(html: string, limit: number, snippetChars: number): WebSearchHit[];
}

/**
 * Engines in priority order. Bing cn is first: probed 2026-10-23 — `www.bing.com`
 * redirects here anyway, and `ensearch=0` makes every query return the same six
 * brand cards while the bare endpoint returns query-dependent results. DDG's
 * HTML endpoint is the fallback (it times out from mainland China), kept for
 * non-CN networks. Both are proven parsers; adding a third source (Baidu/Sogou)
 * only needs another entry here — a parse/fetch failure is skipped silently.
 */
const SEARCH_ENGINES: readonly SearchEngine[] = [
  {
    name: "bing-cn",
    buildUrl: (query) => `https://cn.bing.com/search?q=${encodeURIComponent(query)}`,
    parse: (html, limit, snippetChars) => parseBingResults(html, limit, snippetChars),
  },
  {
    name: "ddg",
    buildUrl: (query) => `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`,
    parse: (html, limit, snippetChars) => parseDdgResults(html, limit, snippetChars),
  },
];

/** Run every registered engine in parallel (bounded by the registry size),
 * each capped by `timeoutMs`; failures/timeouts are skipped silently. */
async function runSearchEngines(query: string, opts: WebSearchOptions): Promise<WebSearchHit[]> {
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const limit = opts.limit ?? DEFAULT_LIMIT;
  const snippetChars = opts.snippetChars ?? DEFAULT_SNIPPET_CHARS;
  const groups = await Promise.all(
    SEARCH_ENGINES.map(async (engine) => {
      try {
        const html = await fetchText(engine.buildUrl(query), timeoutMs);
        if (!html) return [] as WebSearchHit[];
        return engine.parse(html, limit, snippetChars);
      } catch {
        return [] as WebSearchHit[];
      }
    }),
  );
  return mergeSearchHits(groups);
}

/**
 * Search the web for one query. All registered engines run in parallel,
 * each capped by `timeoutMs`; their results are merged and de-duplicated.
 * Returns [] when every engine failed — the caller decides what to do.
 */
export async function searchWeb(query: string, opts: WebSearchOptions = {}): Promise<WebSearchHit[]> {
  const key = JSON.stringify([
    query,
    opts.timeoutMs ?? null,
    opts.limit ?? null,
    opts.snippetChars ?? null,
  ]);
  return cachedSearch(query, opts, key);
}
