import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  fetchPageText,
  searchWeb,
  isPublicUrl,
  urlKey,
  dedupeHits,
  rankHits,
  mergeSearchHits,
  scoreWebSearchHit,
  __clearWebSearchCacheForTests,
  type WebSearchHit,
} from "../src/acp/web-search.js";

type Cb = (res: any) => void;
interface Call {
  url: string;
  req: any;
  cb: Cb;
}

/** Scriptable fake transport. No real socket or DNS request is ever made. */
const m = vi.hoisted(() => {
  const state = {
    calls: [] as Call[],
    onRequest: null as ((call: Call) => void) | null,
    dnsAddress: "93.184.216.34",
    reset() {
      this.calls = [];
      this.onRequest = null;
      this.dnsAddress = "93.184.216.34";
    },
  };
  const makeReq = (target: URL, cb: Cb) => {
    const req: any = {
      setTimeout() { return req; },
      on() { return req; },
      destroy() { return req; },
      end() {
        const call: Call = { url: target.toString(), req, cb };
        state.calls.push(call);
        if (state.onRequest) state.onRequest(call);
        return req;
      },
    };
    return req;
  };
  return { state, makeReq };
});

vi.mock("node:http", () => ({
  request: (target: URL, _opts: any, cb: Cb) => m.makeReq(target, cb),
}));
vi.mock("node:https", () => ({
  request: (target: URL, _opts: any, cb: Cb) => m.makeReq(target, cb),
}));
vi.mock("node:dns/promises", () => ({
  lookup: async () => [{ address: m.state.dnsAddress, family: 4 }],
}));

const flush = () => new Promise<void>((resolve) => setImmediate(resolve));

/** Drive a captured request to a canned HTTP response. */
function respond(call: Call, opts: { status?: number; headers?: Record<string, string>; body?: string } = {}): void {
  const { status = 200, headers = {}, body = "" } = opts;
  const listeners: Record<string, Array<(chunk?: any) => void>> = {};
  const res: any = {
    statusCode: status,
    headers,
    resume() { return res; },
    on(event: string, fn: (chunk?: any) => void) {
      (listeners[event] ??= []).push(fn);
      return res;
    },
  };
  call.cb(res);
  if (body) for (const fn of listeners["data"] ?? []) fn(Buffer.from(body));
  for (const fn of listeners["end"] ?? []) fn();
}

const hit = (title: string, url: string, snippet = ""): WebSearchHit => ({ title, url, snippet });

beforeEach(() => {
  m.state.reset();
  __clearWebSearchCacheForTests();
});

afterEach(() => {
  vi.restoreAllMocks();
});

// --- 聚合去重 / 排序 --------------------------------------------------------

describe("跨引擎聚合与排序", () => {
  it("urlKey 去掉 query/hash 并小写", () => {
    expect(urlKey("https://X.Dev/Path?a=1#frag")).toBe("https://x.dev/path");
  });

  it("dedupeHits 保留先出现的引擎结果", () => {
    const direct = dedupeHits([hit("first", "https://x.dev/p?a=1"), hit("duplicate", "https://X.DEV/p?b=2")]);
    expect(direct.map((h) => h.title)).toEqual(["first"]);
    const merged = mergeSearchHits([
      [hit("first", "https://x.dev/p?a=1")],
      [hit("duplicate", "https://X.DEV/p?b=2")],
      [hit("unique", "https://y.dev/q")],
    ]);
    expect(merged.map((h) => h.title)).toEqual(["first", "unique"]);
  });

  it("score 规则：提及 +2 / 文档页 +1 / 官方域 +2", () => {
    expect(scoreWebSearchHit(hit("glm-5 价格", "https://x.dev/pricing"), { keys: ["glm-5"], endpointHost: "x.dev" })).toBe(5);
    expect(scoreWebSearchHit(hit("blog", "https://other.dev/post"))).toBe(0);
  });

  it("rankHits 稳定排序：同分时保留引擎优先序", () => {
    const ranked = rankHits(
      [hit("bing-a", "https://a.dev/x"), hit("bing-b", "https://b.dev/y")],
      { keys: [] },
    );
    expect(ranked.map((h) => h.title)).toEqual(["bing-a", "bing-b"]);
  });

  it("searchWeb 并行两引擎并跨引擎去重（首个非空不再短路）", async () => {
    const bingHtml = `<li class="b_algo"><h2><a href="https://vendor.test/docs?x=1">Vendor Docs</a></h2><div class="b_caption"><p>price</p></div></li>
<li class="b_algo"><h2><a href="https://bing.test/p">Bing Only</a></h2><div class="b_caption"><p>b</p></div></li>`;
    const ddgHtml = `<div class="result results_links web-result"><a class="result__a" href="https://vendor.test/docs?utm=ddg">Vendor Docs copy</a><a class="result__snippet">copy</a></div>
<div class="result results_links web-result"><a class="result__a" href="http://ddg.test/p">DDG Only</a><a class="result__snippet">d</a></div>`;
    m.state.onRequest = (call) => {
      if (call.url.includes("cn.bing.com")) respond(call, { body: bingHtml });
      else if (call.url.includes("duckduckgo.com")) respond(call, { body: ddgHtml });
    };

    const results = await searchWeb("vendor", { timeoutMs: 5_000, limit: 4 });
    expect(m.state.calls).toHaveLength(2); // 两个引擎都发起了请求
    expect(results.map((h) => h.title)).toEqual(["Vendor Docs", "Bing Only", "DDG Only"]);
  });
});

// --- 缓存 ------------------------------------------------------------------

describe("TTL + LRU 缓存与 in-flight 合并", () => {
  it("命中缓存不再发请求；key 包含 opts.maxChars", async () => {
    m.state.onRequest = (call) => respond(call, { body: "hello" });
    expect(await fetchPageText("https://public.test/p", { timeoutMs: 5_000, maxChars: 100 })).toBe("hello");
    expect(await fetchPageText("https://public.test/p", { timeoutMs: 5_000, maxChars: 100 })).toBe("hello");
    expect(m.state.calls).toHaveLength(1);
    await fetchPageText("https://public.test/p", { timeoutMs: 5_000, maxChars: 50 });
    expect(m.state.calls).toHaveLength(2); // maxChars 变了 → 新 key
  });

  it("TTL 过期后重新请求", async () => {
    let now = 1_000_000;
    vi.spyOn(Date, "now").mockImplementation(() => now);
    m.state.onRequest = (call) => respond(call, { body: "fresh" });
    await fetchPageText("https://ttl.test/p", { timeoutMs: 5_000 });
    now += 5 * 60_000 + 1; // 超过默认 5 分钟 TTL
    await fetchPageText("https://ttl.test/p", { timeoutMs: 5_000 });
    expect(m.state.calls).toHaveLength(2);
  });

  it("并发同 key 合并为一次请求（in-flight）", async () => {
    const deferred: Call[] = [];
    m.state.onRequest = (call) => deferred.push(call);
    const p1 = fetchPageText("https://inflight.test/p", { timeoutMs: 5_000 });
    const p2 = fetchPageText("https://inflight.test/p", { timeoutMs: 5_000 });
    await flush();
    expect(m.state.calls).toHaveLength(1);
    expect(deferred).toHaveLength(1);
    respond(deferred[0]!, { body: "shared" });
    expect(await p1).toBe("shared");
    expect(await p2).toBe("shared");
  });
});

// --- 重试 / 限流 ------------------------------------------------------------

describe("429/503 重试与限流", () => {
  it("429 → 200 重试成功，尊重 Retry-After: 0", async () => {
    m.state.onRequest = (call) => {
      if (m.state.calls.length === 1) respond(call, { status: 429, headers: { "retry-after": "0" } });
      else respond(call, { body: "recovered" });
    };
    expect(await fetchPageText("https://rate.test/p", { timeoutMs: 5_000 })).toBe("recovered");
    expect(m.state.calls).toHaveLength(2);
  });

  it("503 → 200 重试成功", async () => {
    m.state.onRequest = (call) => {
      if (m.state.calls.length === 1) respond(call, { status: 503 });
      else respond(call, { body: "back" });
    };
    expect(await fetchPageText("https://flaky.test/p", { timeoutMs: 5_000 })).toBe("back");
    expect(m.state.calls).toHaveLength(2);
  });

  it("Retry-After 指定的退避确实被等待", async () => {
    m.state.onRequest = (call) => {
      if (m.state.calls.length === 1) respond(call, { status: 429, headers: { "retry-after": "1" } });
      else respond(call, { body: "waited" });
    };
    const start = performance.now();
    expect(await fetchPageText("https://slow.test/p", { timeoutMs: 8_000 })).toBe("waited");
    expect(performance.now() - start).toBeGreaterThanOrEqual(900);
  });

  it("重试上限：持续 429 时最多 3 次请求（首次 + 2 次退避）", async () => {
    m.state.onRequest = (call) => respond(call, { status: 429, headers: { "retry-after": "0" } });
    expect(await fetchPageText("https://always429.test/p", { timeoutMs: 20_000 })).toBe("");
    expect(m.state.calls).toHaveLength(3);
  });
});

// --- SSRF 防护 --------------------------------------------------------------

describe("SSRF 防护", () => {
  const privateUrls = [
    "http://127.0.0.1/",
    "http://10.0.0.1/",
    "http://172.16.0.1/",
    "http://192.168.1.1/",
    "http://169.254.169.254/latest/meta-data/", // 云元数据
    "http://2130706433/", // 十进制 127.0.0.1
    "http://0x7f000001/", // 十六进制 127.0.0.1
    "http://0177.0.0.1/", // 八进制 127.0.0.1
    "http://127.1/", // 简写 127.0.0.1
    "http://[::1]/",
    "http://[fe80::1]/",
    "http://[fec0::1]/",
    "http://[::ffff:127.0.0.1]/",
    "file:///etc/passwd",
  ];
  for (const url of privateUrls) {
    it(`拒绝私网/回环/本地绕过：${url}`, async () => {
      expect(await isPublicUrl(url)).toBe(false);
    });
  }

  it("允许公网 IP 与 http(s)", async () => {
    expect(await isPublicUrl("https://93.184.216.34/")).toBe(true);
  });

  it("域名解析到私网地址时拒绝且从不发请求", async () => {
    m.state.dnsAddress = "10.0.0.5";
    expect(await isPublicUrl("http://internal.test/secret")).toBe(false);
    expect(await fetchPageText("http://internal.test/secret", { timeoutMs: 5_000 })).toBe("");
    expect(m.state.calls).toHaveLength(0);
  });

  it("重定向目标是私网时在第二次请求前被拦截", async () => {
    m.state.onRequest = (call) => {
      if (m.state.calls.length === 1) {
        respond(call, { status: 302, headers: { location: "http://127.0.0.1/admin" } });
      }
    };
    expect(await fetchPageText("https://public.test/redirect", { timeoutMs: 5_000 })).toBe("");
    await flush();
    expect(m.state.calls).toHaveLength(1);
  });

  // RFC2544 基准测试段 198.18.0.0/15 不可公网路由，常被本地代理/TUN 当作
  // fake-IP（本机 DNS 会把 cn.bing.com 解析到 198.18.1.66）。须允许检索，
  // 但这不是放开内网访问：其它拒绝规则保持不变。
  const fakeIpUrls = [
    "https://198.18.1.66/",
    "https://198.19.255.255/",
  ];
  for (const url of fakeIpUrls) {
    it(`允许 RFC2544 fake-IP 段：${url}`, async () => {
      expect(await isPublicUrl(url)).toBe(true);
    });
  }

  it("198.18/15 相邻段按原规则处理（198.17 / 198.20 视为公网）", async () => {
    expect(await isPublicUrl("https://198.17.255.255/")).toBe(true);
    expect(await isPublicUrl("https://198.20.0.1/")).toBe(true);
  });

  it("域名 DNS 解析到 198.18.x 时允许且实际发出请求（两条路径一致）", async () => {
    m.state.dnsAddress = "198.18.1.66";
    m.state.onRequest = (call) => respond(call, { body: "bing-ok" });
    expect(await isPublicUrl("http://cn.bing.test/search?q=x")).toBe(true);
    expect(await fetchPageText("http://cn.bing.test/search?q=x", { timeoutMs: 5_000 })).toBe("bing-ok");
    expect(m.state.calls).toHaveLength(1);
  });

  it("其它保留/私网段仍拒绝：CGNAT / IETF 协议分配 / 多播 / IPv6 未指定", async () => {
    for (const url of [
      "http://100.64.0.1/",   // CGNAT (RFC 6598)
      "http://192.0.0.1/",    // IETF protocol assignments
      "http://224.0.0.1/",    // multicast
      "http://[::]/",         // IPv6 unspecified
    ]) {
      expect(await isPublicUrl(url)).toBe(false);
    }
  });
});
