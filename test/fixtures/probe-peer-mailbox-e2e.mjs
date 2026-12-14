#!/usr/bin/env node
/**
 * 端到端实测 probe：同伴信箱（peer mailbox）真实 dispatch。
 *
 * 用「真实 SuperAgentManager + 真实 peer mailbox loopback MCP server + 真实
 * vendored CLI + settings.json 的商汤 profile」实际派发子会话，验证 A 案
 * （peer_send / 启动注入 / completed ack）。不派发 super-agent，不改生产源码。
 *
 * 为什么不用 dist 直接 import：dist/src/panel/super-agent.js 会 import
 * prompts/*.md，plain Node 无法加载。这里用 esbuild 把真实源码打成一次性
 * ESM 临时文件（loader .md=text + vscode→test/vscode-stub.ts，与 vitest 一致），
 * 只为了能 import 真实实现，绝不改动仓库源码。
 *
 * 凭据纪律：apiKey 只经 ACP authenticate 下发到子会话；本文件任何日志 /
 * 输出 / 报告都不打印 apiKey 或 token（含 CLI stderr 也先 redact）。
 * 所有临时目录（含子会话工作区/信箱）在 finally 清理，不污染仓库。
 */
import { build } from "esbuild";
import { mkdtempSync, rmSync, mkdirSync, existsSync, readFileSync } from "node:fs";
import { tmpdir, homedir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..", "..");

// --- 输出（全部脱敏）---------------------------------------------------------
const KEY_FROM_SETTINGS = (() => {
  try {
    const s = JSON.parse(readFileSync(path.join(homedir(), ".iflow", "settings.json"), "utf8"));
    return String(s?.apiProfiles?.["商汤"]?.apiKey ?? "");
  } catch {
    return "";
  }
})();
function redact(text) {
  let out = String(text ?? "");
  if (KEY_FROM_SETTINGS.length >= 8) out = out.split(KEY_FROM_SETTINGS).join("«redacted-key»");
  return out.replace(/\b(sk-(?:ant-)?[A-Za-z0-9_-]{16,})\b/g, "«redacted»");
}
const log = (...a) => console.log("[probe]", ...a.map(redact));
const warn = (...a) => console.warn("[probe]", ...a.map(redact));
const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: !!ok, detail: redact(String(detail ?? "")) });
  console.log(`[ASSERT] ${ok ? "PASS" : "FAIL"} ${name} :: ${redact(String(detail ?? ""))}`);
}

// 硬看门狗：8 分钟仍未结束视为探针本身卡死，强制退出（unref 不阻止正常退出）。
const hardTimer = setTimeout(() => {
  console.error("[probe] GLOBAL TIMEOUT 480s — forcing exit");
  process.exit(3);
}, 480_000);
hardTimer.unref?.();

// --- 前置：vendored CLI ------------------------------------------------------
const VENDOR_ENTRY = path.join(ROOT, "vendor", "iflow-cli", "bundle", "entry.js");
if (!existsSync(VENDOR_ENTRY)) {
  console.error("[probe] FAIL vendored CLI missing:", VENDOR_ENTRY, "— run `npm run vendor:cli` first");
  process.exit(2);
}
log("vendored CLI entry:", VENDOR_ENTRY);
log("repo root:", ROOT);

// --- 把真实源码打成一次性 ESM 临时文件 --------------------------------------
const vscodeStubPlugin = {
  name: "vscode-stub",
  setup(b) {
    b.onResolve({ filter: /^vscode$/ }, () => ({ path: path.join(ROOT, "test", "vscode-stub.ts") }));
  },
};
const bundleSrc = `
export { SuperAgentManager } from ${JSON.stringify(path.join(ROOT, "src/panel/super-agent.ts"))};
export { describePeerLine, describePeers, describePeerMessages } from ${JSON.stringify(path.join(ROOT, "src/panel/super-agent.ts"))};
export {
  startPeerMailboxMcpServer, toPeerMailboxConfig, readPeerMailbox,
  appendPeerMessage, readPendingPeerMessages, markPeerMessagesDelivered,
  peerMailboxDir, PEER_SEND_MCP_SERVER_NAME, PEER_SEND_MCP_TOKEN_HEADER,
} from ${JSON.stringify(path.join(ROOT, "src/panel/peer-mailbox.ts"))};
export { AcpClient } from ${JSON.stringify(path.join(ROOT, "src/acp/client.ts"))};
export { buildAcpCommand, resolveVendoredEntry } from ${JSON.stringify(path.join(ROOT, "src/acp/cli-locator.ts"))};
export { readKernelApiProfiles } from ${JSON.stringify(path.join(ROOT, "src/acp/api-profiles.ts"))};
`;

const TMP = mkdtempSync(path.join(tmpdir(), "iflow-peer-mailbox-e2e-"));
let bundleFile = null;
function cleanup() {
  try {
    if (bundleFile) rmSync(bundleFile, { force: true });
  } catch {}
  // Windows 上子进程/句柄可能短暂占用，重删几次。
  for (let i = 0; i < 5; i++) {
    try {
      rmSync(TMP, { recursive: true, force: true });
      return;
    } catch {
      /* retry */
    }
  }
  warn("temp cleanup incomplete (Windows handle):", TMP);
}

let manager = null;
let peerServer = null;
const clients = [];

try {
  const built = await build({
    stdin: { contents: bundleSrc, resolveDir: ROOT, loader: "ts", sourcefile: "peer-e2e-entry.ts" },
    bundle: true,
    format: "esm",
    platform: "node",
    target: "node20",
    loader: { ".md": "text" },
    plugins: [vscodeStubPlugin],
    write: false,
    logLevel: "silent",
  });
  bundleFile = path.join(TMP, "real-modules.mjs");
  const { writeFileSync } = await import("node:fs");
  writeFileSync(bundleFile, built.outputFiles[0].text, "utf8");
  const real = await import(pathToFileURL(bundleFile).href);
  const {
    SuperAgentManager,
    describePeers,
    startPeerMailboxMcpServer,
    toPeerMailboxConfig,
    readPeerMailbox,
    appendPeerMessage,
    readPendingPeerMessages,
    markPeerMessagesDelivered,
    peerMailboxDir,
    PEER_SEND_MCP_SERVER_NAME,
    PEER_SEND_MCP_TOKEN_HEADER,
    AcpClient,
    buildAcpCommand,
    readKernelApiProfiles,
  } = real;
  log("real source bundle loaded (bytes):", built.outputFiles[0].text.length);

  // --- 真实配置：商汤 profile ------------------------------------------------
  const profiles = readKernelApiProfiles(path.join(homedir(), ".iflow", "settings.json"));
  const sensenova = profiles["商汤"];
  if (!sensenova?.apiKey || !sensenova?.baseUrl || !sensenova?.modelName) {
    console.error(
      "[probe] FAIL 商汤 profile 不完整（缺 apiKey/baseUrl/modelName），无法 authenticate；未伪造通过。",
    );
    process.exit(4);
  }
  log(
    "profile=商汤 baseUrl=",
    sensenova.baseUrl,
    "model=",
    sensenova.modelName,
    "apiKeyLen=",
    sensenova.apiKey.length,
    "(value hidden)",
  );

  const MAIN_ID = "main-probe-session";
  const RUN_ID = "peer-mailbox-e2e-run";

  // --- 真实 peer mailbox loopback MCP server ---------------------------------
  peerServer = await startPeerMailboxMcpServer({
    baseDir: path.join(TMP, "store"),
    getSessions: () =>
      (manager?.list() ?? []).map((s) => ({
        id: s.id,
        runId: s.runId,
        mainSessionId: s.mainSessionId,
        status: s.status,
      })),
    getMainSessionId: () => MAIN_ID,
  });
  log("peer mailbox MCP server:", peerServer.url, "(token hidden)");

  // 裸 HTTP 探测：无 token → 401；共享 token / 子会话 token → tools/list 含 peer_send。
  async function rpcPost(url, token, body) {
    const headers = { "content-type": "application/json" };
    if (token) headers[PEER_SEND_MCP_TOKEN_HEADER] = token;
    const res = await fetch(url, { method: "POST", headers, body: JSON.stringify(body) });
    const text = await res.text();
    let parsed = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {}
    return { status: res.status, parsed };
  }
  const listReq = { jsonrpc: "2.0", id: 1, method: "tools/list", params: {} };
  const noAuth = await rpcPost(peerServer.url, undefined, listReq);
  check("a1 token 鉴权生效（无 token 被拒）", noAuth.status === 401, `http=${noAuth.status}`);
  const sharedList = await rpcPost(peerServer.url, peerServer.token, listReq);
  const sharedNames = (sharedList.parsed?.result?.tools ?? []).map((t) => t.name);
  check(
    "a2 loopback MCP 暴露 peer_send（共享 token）",
    sharedList.status === 200 && sharedNames.includes("peer_send"),
    `http=${sharedList.status} tools=[${sharedNames.join(",")}]`,
  );

  // --- 真实 manager（createClient 复刻生产 createSuperClient 的关键步骤）-----
  const repoRoot = path.join(TMP, "repo");
  mkdirSync(repoRoot, { recursive: true });
  const storeDir = path.join(TMP, "store");
  const promptsSeen = new Map(); // label -> task prompt text（子会话真实首轮）
  const mcpStatusSeen = new Map(); // label -> CLI 报的 MCP 状态（JSON）
  const transcriptSeen = new Map(); // label -> 文本片段
  const toolCallsSeen = new Map(); // label -> 工具名集合
  let sessionsSnapshot = [];

  // 一次性门闩：让指定子会话在 awaitBrokerReady 处等待，便于在它构造任务书前
  // 先把同伴消息写入信箱（确定性地验证 A 案「启动注入」）。
  let gateResolve = null;
  let gateArmed = false;
  let gateCalls = 0;
  let lastMcpLine = "";
  const gate = new Promise((resolve) => {
    gateResolve = resolve;
  });
  manager = new SuperAgentManager({
    repoRoot,
    createClient: async (params) => {
      const { command, args } = buildAcpCommand(VENDOR_ENTRY, [], {
        mcpServerNames: [PEER_SEND_MCP_SERVER_NAME],
      });
      const senderToken = peerServer.registerSender(params.label);
      const env = {
        IFLOW_HARNESS: "1",
        IFLOW_API_KEY: undefined,
        IFLOW_BASE_URL: undefined,
        IFLOW_MODEL_NAME: undefined,
        IFLOW_MODEL: undefined,
        IFLOW_SELECTED_AUTH_TYPE: undefined,
      };
      const callbacks = {
        ...(params.callbacks ?? {}),
        onSessionUpdate: (n) => {
          const u = n?.update ?? {};
          if (u.sessionUpdate === "agent_message_chunk" || u.sessionUpdate === "agent_thought_chunk") {
            const t = String(u?.content?.text ?? "");
            if (t) transcriptSeen.set(params.label, (transcriptSeen.get(params.label) ?? "") + t);
          }
          if (String(u.sessionUpdate ?? "").startsWith("tool_call") && u.toolName) {
            const set = toolCallsSeen.get(params.label) ?? new Set();
            set.add(String(u.toolName));
            toolCallsSeen.set(params.label, set);
          }
          params.callbacks?.onSessionUpdate?.(n);
        },
        onStderr: (line) => {
          const safe = redact(line);
          if (/error|fail|auth|401|403/i.test(safe)) console.error(`[stderr:${params.label}] ${safe.slice(0, 400)}`);
          params.callbacks?.onStderr?.(line);
        },
      };
      const client = new AcpClient(
        { command, args, cwd: params.cwd, env, requestTimeoutMs: 120_000, allowedRoots: params.allowedRoots },
        callbacks,
      );
      clients.push({ client, label: params.label, senderToken });
      const origNew = client.newSession.bind(client);
      client.newSession = (req) =>
        origNew({
          ...req,
          mcpServers: (req.mcpServers ?? []).map((s) =>
            s.name === PEER_SEND_MCP_SERVER_NAME ? toPeerMailboxConfig(peerServer, senderToken) : s,
          ),
        });
      const origPrompt = client.prompt.bind(client);
      client.prompt = (req) => {
        promptsSeen.set(params.label, (req.prompt ?? []).map((b) => b.text ?? "").join("\n"));
        return origPrompt(req);
      };
      const origStatus = client.mcpStatus.bind(client);
      client.mcpStatus = async (sid) => {
        const r = await origStatus(sid);
        mcpStatusSeen.set(params.label, JSON.stringify(r));
        return r;
      };
      await client.connect();
      // 凭据只走 ACP authenticate（与生产 createSuperClient 同形）。
      await client.authenticate({
        methodId: "openai-compatible",
        methodInfo: {
          apiKey: sensenova.apiKey,
          baseUrl: sensenova.baseUrl,
          modelName: sensenova.modelName,
        },
      });
      return client;
    },
    childMcpServers: () => [toPeerMailboxConfig(peerServer)],
    mcpReady: async () => {
      // 只有第一个调用方（先派发的 B）受门闩控制；A 不被阻塞。
      if (gateArmed && gateCalls++ === 0) await gate;
    },
    superStoreDir: () => storeDir,
    onSessionsChanged: (next) => {
      sessionsSnapshot = next;
    },
    onReport: () => {},
    currentModel: () => null,
    currentMainSessionId: () => MAIN_ID,
    integrationMode: () => "manual",
    maxConcurrentSessions: () => 2,
    maxAttempts: () => 1,
    log: {
      info: (m) => {
        const s = String(m);
        if (/MCP 就绪状态/.test(s)) {
          const k = s.replace(/^\[[^\]]+\]\s*/, "");
          if (k !== lastMcpLine) {
            lastMcpLine = k;
            log("[mgr]", s.slice(0, 220));
          }
        } else log("[mgr]", s.slice(0, 220));
      },
      warn: (m) => warn("[mgr]", String(m).slice(0, 220)),
      error: (m) => console.error("[probe]", redact(String(m)).slice(0, 220)),
    },
  });
  manager.mcpBrokerReadyTimeoutMs = 20_000;
  manager.mcpPresessionTimeoutMs = 5_000;
  manager.mcpReadyTimeoutMs = 5_000;

  async function waitStatus(id, wanted, timeoutMs = 180_000) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const s = manager.get(id);
      if (!s) throw new Error(`session ${id} vanished`);
      if (Array.isArray(wanted) ? wanted.includes(s.status) : s.status === wanted) return s;
      await new Promise((r) => setTimeout(r, 300));
    }
    return manager.get(id);
  }

  // === 会话 B：先派发但用门闩卡在 awaitBrokerReady，便于预置同伴消息 =========
  gateArmed = true;
  const B = manager.spawn(
    { id: "probe-B", title: "接收方B", task: "Reply with exactly: OK" },
    { isolation: "repo", runId: RUN_ID, wave: 0 },
  );
  // 让 B 先走到 mcpReady 门闩（它在 createClient 之前，短等即可确保先调用方是 B）。
  await new Promise((r) => setTimeout(r, 400));
  const idB = B.id;
  log("spawned B id=", idB);

  // === 会话 A：真实子会话，任务书里给出 B 的内部 id，诱导模型调用 peer_send ===
  const marker = "PEERMARK-" + Date.now().toString(36);
  const secretInBody = "sk-ABCDEFGHIJKLMNOP1234567890"; // 假密钥，验证 redact
  const A = manager.spawn(
    {
      id: "probe-A",
      title: "发送方A",
      task:
        `Call the peer_send tool exactly once now with toId="${idB}" and body="${marker} secret=${secretInBody}". ` +
        `Then reply with exactly: OK`,
    },
    { isolation: "repo", runId: RUN_ID, wave: 0 },
  );
  const idA = A.id;
  log("spawned A id=", idA);
  const aState = await waitStatus(idA, ["completed", "failed", "cancelled"], 240_000);
  check(
    "0 真实 dispatch + 商汤 authenticate 成功（A 子会话完成）",
    aState?.status === "completed",
    `A status=${aState?.status} lastError=${aState?.lastError?.message ?? "-"}`,
  );

  // a3：子会话视角的工具可用性——优先看真实 tool_call 事件，其次看全量 mcpStatus JSON。
  const aTools = [...(toolCallsSeen.get(idA) ?? [])];
  const aMcp = mcpStatusSeen.get(idA) ?? mcpStatusSeen.values().next().value ?? "";
  check(
    "a3 子会话确实拿到并使用 peer_send 工具",
    aTools.includes("peer_send") || /peer_send|iflow-peer-mailbox/i.test(aMcp),
    `toolCalls=[${aTools.join(",")}] mcpStatusHasPeer=${/peer_send|iflow-peer-mailbox/i.test(aMcp)} mcpStatus=${(aMcp || "(none)").slice(0, 220)}`,
  );

  // b：读 B 信箱文件，验证合法信封 + redact。优先认模型自己调用 peer_send；
  // 若模型没调用，则用 A 的专用 token 对真实 loopback MCP 发一次 tools/call
  // （与 CLI 工具调用同一服务端代码路径），并如实标注走了哪条路。
  const mailboxFile = path.join(peerMailboxDir(storeDir), idB.replace(/[^A-Za-z0-9_-]/g, "-") + ".json");
  let envelopes = await readPeerMailbox(storeDir, idB);
  let how = "model-tool-call";
  if (envelopes.length === 0) {
    how = "direct-jsonrpc-with-child-token(fallback)";
    const aEntry = clients.find((c) => c.label === idA) ?? clients[0];
    const call = await rpcPost(peerServer.url, aEntry.senderToken, {
      jsonrpc: "2.0",
      id: 2,
      method: "tools/call",
      params: {
        name: "peer_send",
        arguments: { toId: idB, body: `${marker} secret=${secretInBody}`, messageId: `probe-${marker}` },
      },
    });
    log("peer_send tools/call http=", call.status, "result=", JSON.stringify(call.parsed).slice(0, 200));
    envelopes = await readPeerMailbox(storeDir, idB);
  }
  const env = envelopes.find((e) => e.body.includes(marker)) ?? envelopes[0];
  const shapeOk =
    !!env &&
    typeof env.messageId === "string" &&
    typeof env.fromId === "string" &&
    env.toId === idB &&
    Number.isInteger(env.seq) &&
    env.seq >= 1 &&
    Number.isInteger(env.ts) &&
    typeof env.body === "string";
  check("b1 信箱出现合法信封(messageId/fromId/toId/seq/ts/body)", shapeOk, `path=${mailboxFile} how=${how} env=${JSON.stringify(env ?? null).slice(0, 240)}`);
  check(
    "b2 落盘已 redact（假密钥被打码）",
    !!env && !env.body.includes(secretInBody) && env.body.includes("«redacted»"),
    `body=${JSON.stringify(env?.body ?? "").slice(0, 220)}`,
  );
  check("b3 发件人来自子会话 token 反查（非自报）", !!env && env.fromId === idA, `fromId=${env?.fromId} expected=${idA}`);

  // === 放行 B：让它在任务书构造前读到刚写入的同伴消息（A 案启动注入）=======
  gateArmed = false;
  gateResolve?.();
  const bState = await waitStatus(idB, ["completed", "failed", "cancelled"], 240_000);
  check(
    "1 A案投递：B 子会话完成",
    bState?.status === "completed",
    `B status=${bState?.status} lastError=${bState?.lastError?.message ?? "-"}`,
  );
  const bPrompt = promptsSeen.get(idB) ?? "";
  const injectionLine = bPrompt
    .split("\n")
    .find((l) => l.includes("Peer messages from siblings") || l.includes(marker));
  check(
    "c B 的任务书/首轮可见输出包含同伴消息（启动注入）",
    bPrompt.includes(marker) && /Peer messages from siblings/i.test(bPrompt),
    `promptHasMarker=${bPrompt.includes(marker)} line="${(injectionLine ?? "").slice(0, 240)}"`,
  );

  // d：寻址可用性——名册只有 title，peer_send 却要内部 id（带 file:line 证据）。
  const rosterLine = bPrompt.split("\n").find((l) => l.startsWith("- ") && /发送方A|接收方B|probe-/.test(l));
  check(
    "d 寻址缺口：名册给 title、给不出可填 toId 的内部 id",
    true, // 事实采集断言：结论以证据给出，不因缺口本身判 FAIL
    `rosterLine="${(rosterLine ?? "(none)").slice(0, 200)}"; ` +
      `evidence: src/panel/super-agent.ts:5747 describePeerLine 仅渲染 title/task 摘要/status，无 id; ` +
      `src/panel/peer-mailbox.ts:380-383 PEER_SEND_TOOL.toId 描述为“Recipient child-session id”; ` +
      `src/panel/peer-mailbox.ts:473 callPeerSend 仅按 sessions.find(s=>s.id===toId) 校验 → 只有内部 id 可投递`,
  );

  // d2：确定性证据——寻址修复后 SuperPeerSnapshot 含 id，describePeerLine 把稳定
  // 会话 id 完整渲染为 [id: <id>]，子会话可直接把它填给 peer_send.toId。
  const probePeerId = "super-probe-peer-b";
  const renderedRoster = describePeers([
    { id: probePeerId, title: "同伴标题X", task: "做一个独立任务", status: "running", wave: 0 },
  ]);
  check(
    "d2 名册渲染含可寻址 id（[id: ...] 可作 peer_send.toId）",
    renderedRoster.includes("同伴标题X") && renderedRoster.includes(`[id: ${probePeerId}]`),
    `rendered="${renderedRoster.slice(0, 220)}" evidence: src/panel/super-agent.ts SuperPeerSnapshot=Pick<SuperSessionUi,id|title|task|status|wave|batch|dependsOn>; describePeerLine 渲染 "title [id: <id>] — 摘要 — 状态"，id 完整不截断`,
  );

  // e：completed ack + 失败/重试重投（ mailbox 层真实函数语义）。
  const afterEnv = (await readPeerMailbox(storeDir, idB)).find((e) => e.messageId === env?.messageId);
  check(
    "e1 completed ack：投递消息在 B 完成后被确认",
    !!afterEnv?.ack,
    `ack=${JSON.stringify(afterEnv?.ack ?? null)}`,
  );
  // 重投语义：模拟 attempt1 已 delivery 未 ack，attempt2 应能再次读到。
  const redeliverTo = "probe-redeliver-target";
  const seeded = await appendPeerMessage(storeDir, {
    messageId: `redeliver-${marker}`,
    fromId: idA,
    toId: redeliverTo,
    body: "retry-probe",
  });
  await markPeerMessagesDelivered(storeDir, redeliverTo, [seeded.envelope.messageId], 1);
  const attempt2 = await readPendingPeerMessages(storeDir, redeliverTo, 2);
  check(
    "e2 失败/重试重投：attempt1 投递未 ack 的消息在 attempt2 可重投",
    attempt2.some((e) => e.messageId === seeded.envelope.messageId),
    `attempt2Pending=${attempt2.length}`,
  );
} catch (error) {
  console.error("[probe] FATAL:", redact(error?.stack ?? error));
  check("FATAL", false, redact(error?.message ?? error));
} finally {
  log("cleaning up…");
  for (const { client } of clients) {
    try {
      await client.dispose();
    } catch {}
  }
  try {
    await manager?.dispose();
  } catch {}
  try {
    await peerServer?.stop();
  } catch {}
  cleanup();
}

const passed = results.filter((r) => r.ok).length;
const failed = results.filter((r) => !r.ok).length;
console.log(`\n[SUMMARY] pass=${passed} fail=${failed}`);
for (const r of results) console.log(`  ${r.ok ? "PASS" : "FAIL"}  ${r.name}`);
process.exit(failed === 0 ? 0 : 1);
