#!/usr/bin/env node
/**
 * 端到端实测 probe：B 案「运行中实时投递」（真实商汤模型 + 真实 vendored CLI）。
 *
 * 与 probe-peer-mailbox-e2e.mjs（A 案：启动注入）不同，这里验证的是
 * peer_send 落信箱后，宿主通过 onEnqueued → deliverPeerMessageToLiveClient →
 * AcpClient.deliverPeerMessage → vendored CLI 的 `_iflow/peer/deliver` Mod，把
 * 同伴消息在**收件人仍在运行**时注入到下一个工具轮次的安全边界。
 *
 * 场景：同时派发两个真实子会话 A、B（同一 runId）。
 *  - B 先派发，执行一串多步可观测工作（含一次 20s 的 node 等待保证与 A 重叠）；
 *    任务书里写明：一旦在收到的同伴消息里看到 PEERMARK- 前缀 token，就用一次
 *    工具调用把该 token 写进 b_marker.txt，且不得在文本/思考里复述它。
 *  - A 在 B 已经 running 且产生首个工具调用后再派发。A 的任务书**不写 B 的 id**，
 *    只要求「从名册的 [id: ...] 里读出同伴 id 作为 toId」调 peer_send，body 带
 *    唯一标记 PEERMARK-<random>。这同时验证寻址端到端成立。
 *
 * 断言（均基于真实观测，不伪造）：
 *  1) deliverPeerMessage 返回 accepted=true（走实时通道，不是 unsupported/not_found）；
 *  2) B 在运行中确实收到并反应：PEERMARK 出现在 B completed 之前的工具/文本事件里，
 *     且该事件时间 > 投递 accepted 时间（证明是运行中注入，不是启动注入）；
 *  3) tool_call/tool_result 配对无错、B 正常 completed、无协议错误；
 *  4) 寻址端到端：A 用名册里的 id，A 的任务书不含硬编码的 B id；
 *  5) 不重复：B 的可观测输出/落盘文件里同一条 PEERMARK 只出现一次。
 *
 * 纪律：只新增/扩展 test/fixtures 探针，不改任何生产源码；apiKey 只经 ACP
 * authenticate 下发，日志/报告一律 redact；所有临时目录 finally 清理。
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

// 硬看门狗：9 分钟仍未结束视为探针卡死，强制退出。
const hardTimer = setTimeout(() => {
  console.error("[probe] GLOBAL TIMEOUT 540s — forcing exit");
  process.exit(3);
}, 540_000);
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
export { SuperAgentManager, describePeers } from ${JSON.stringify(path.join(ROOT, "src/panel/super-agent.ts"))};
export {
  startPeerMailboxMcpServer, toPeerMailboxConfig, readPeerMailbox,
  appendPeerMessage, peerMailboxDir, PEER_SEND_MCP_SERVER_NAME, PEER_SEND_MCP_TOKEN_HEADER,
} from ${JSON.stringify(path.join(ROOT, "src/panel/peer-mailbox.ts"))};
export { AcpClient } from ${JSON.stringify(path.join(ROOT, "src/acp/client.ts"))};
export { buildAcpCommand } from ${JSON.stringify(path.join(ROOT, "src/acp/cli-locator.ts"))};
export { readKernelApiProfiles } from ${JSON.stringify(path.join(ROOT, "src/acp/api-profiles.ts"))};
`;

const TMP = mkdtempSync(path.join(tmpdir(), "iflow-peer-live-e2e-"));
let bundleFile = null;
function cleanup() {
  try {
    if (bundleFile) rmSync(bundleFile, { force: true });
  } catch {}
  for (let i = 0; i < 5; i++) {
    try {
      rmSync(TMP, { recursive: true, force: true });
      return;
    } catch {
      /* Windows 句柄可能短暂占用，重试 */
    }
  }
  warn("temp cleanup incomplete (Windows handle):", TMP);
}

let manager = null;
let peerServer = null;
const clients = [];

try {
  const built = await build({
    stdin: { contents: bundleSrc, resolveDir: ROOT, loader: "ts", sourcefile: "peer-live-e2e-entry.ts" },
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
    console.error("[probe] FAIL 商汤 profile 不完整（缺 apiKey/baseUrl/modelName）；未伪造通过。");
    process.exit(4);
  }
  log(
    "profile=商汤 baseUrl=", sensenova.baseUrl, "model=", sensenova.modelName,
    "apiKeyLen=", sensenova.apiKey.length, "(value hidden)",
  );

  const MAIN_ID = "main-probe-session";
  const RUN_ID = "peer-live-e2e-run";

  // --- 观测记录（全部带时间戳，用于证明时序）---------------------------------
  const promptsSeen = new Map(); // label -> 真实首轮 taskPrompt
  const events = new Map(); // label -> [{t, kind, ...}]，kind ∈ agent_message_chunk|agent_thought_chunk|tool_call|tool_call_update
  const stderrSeen = new Map(); // label -> [line...]
  const statusLog = []; // [{label,status,t}]
  const deliveryReplies = []; // [{label,sessionId,messageId,reply,t,bStatusAtCall}]
  const enqueued = []; // [{messageId,toId,fromId,t}] —— onEnqueued 钩子触发证据
  const toolCalls = new Map(); // label -> Set<toolName>
  const seen = (label) => {
    if (!events.has(label)) events.set(label, []);
    return events.get(label);
  };

  // --- 真实 peer mailbox loopback MCP server（含 B 案 onEnqueued 钩子）--------
  peerServer = await startPeerMailboxMcpServer({
    baseDir: path.join(TMP, "store"),
    getSessions: () =>
      (manager?.list() ?? []).map((s) => ({
        id: s.id, runId: s.runId, mainSessionId: s.mainSessionId, status: s.status,
      })),
    getMainSessionId: () => MAIN_ID,
    onEnqueued: (envelope) => {
      enqueued.push({ messageId: envelope.messageId, toId: envelope.toId, fromId: envelope.fromId, t: Date.now() });
      // 生产 super-agent-host.ts:1153 的真实调用形态。
      return manager.deliverPeerMessageToLiveClient(envelope);
    },
  });
  log("peer mailbox MCP server:", peerServer.url, "(token hidden)");

  async function rpcPost(url, token, body) {
    const headers = { "content-type": "application/json" };
    if (token) headers[PEER_SEND_MCP_TOKEN_HEADER] = token;
    const res = await fetch(url, { method: "POST", headers, body: JSON.stringify(body) });
    const text = await res.text();
    let parsed = null;
    try { parsed = text ? JSON.parse(text) : null; } catch {}
    return { status: res.status, parsed };
  }
  const listReq = { jsonrpc: "2.0", id: 1, method: "tools/list", params: {} };
  const noAuth = await rpcPost(peerServer.url, undefined, listReq);
  check("pre1 token 鉴权生效（无 token 被拒）", noAuth.status === 401, `http=${noAuth.status}`);
  const sharedList = await rpcPost(peerServer.url, peerServer.token, listReq);
  const sharedNames = (sharedList.parsed?.result?.tools ?? []).map((t) => t.name);
  check(
    "pre2 loopback MCP 暴露 peer_send",
    sharedList.status === 200 && sharedNames.includes("peer_send"),
    `http=${sharedList.status} tools=[${sharedNames.join(",")}]`,
  );

  // --- 真实 manager（createClient 复刻生产 createSuperClient 的关键步骤）-----
  const repoRoot = path.join(TMP, "repo");
  mkdirSync(repoRoot, { recursive: true });
  const storeDir = path.join(TMP, "store");

  manager = new SuperAgentManager({
    repoRoot,
    createClient: async (params) => {
      const { command, args } = buildAcpCommand(VENDOR_ENTRY, [], {
        mcpServerNames: [PEER_SEND_MCP_SERVER_NAME],
      });
      const senderToken = peerServer.registerSender(params.label);
      const env = {
        IFLOW_HARNESS: "1",
        IFLOW_API_KEY: undefined, IFLOW_BASE_URL: undefined, IFLOW_MODEL_NAME: undefined,
        IFLOW_MODEL: undefined, IFLOW_SELECTED_AUTH_TYPE: undefined,
      };
      const callbacks = {
        ...(params.callbacks ?? {}),
        onSessionUpdate: (n) => {
          const u = n?.update ?? {};
          const su = String(u.sessionUpdate ?? "");
          const t = Date.now();
          if (su === "agent_message_chunk" || su === "agent_thought_chunk") {
            const text = String(u?.content?.text ?? "");
            if (text) seen(params.label).push({ t, kind: su, text });
          }
          if (su === "tool_call" || su === "tool_call_update") {
            const names = toolCalls.get(params.label) ?? new Set();
            if (u.toolName) names.add(String(u.toolName));
            toolCalls.set(params.label, names);
            const contentText = Array.isArray(u.content)
              ? u.content.map((c) => String(c?.content?.text ?? c?.text ?? "")).join("")
              : "";
            seen(params.label).push({
              t, kind: su, toolCallId: u.toolCallId, toolName: u.toolName,
              status: u.status, args: u.args ? JSON.stringify(u.args) : "",
              contentText, title: String(u.title ?? ""),
            });
          }
          params.callbacks?.onSessionUpdate?.(n);
        },
        onStderr: (line) => {
          const arr = stderrSeen.get(params.label) ?? [];
          arr.push(String(line));
          stderrSeen.set(params.label, arr);
          const safe = redact(line);
          if (/error|fail|auth|401|403|protocol/i.test(safe)) console.error(`[stderr:${params.label}] ${safe.slice(0, 300)}`);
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
      // B 案关键观测点：记录 deliverPeerMessage 的真实 reply（accepted / reason）。
      const origDeliver = client.deliverPeerMessage.bind(client);
      client.deliverPeerMessage = async (sessionId, envelope) => {
        const reply = await origDeliver(sessionId, envelope);
        const bState = manager?.get(params.label);
        deliveryReplies.push({
          label: params.label, sessionId, messageId: envelope?.messageId, reply,
          t: Date.now(), bStatusAtCall: bState?.status, bCliIdAtCall: bState?.cliSessionId,
        });
        log("deliverPeerMessage reply:", JSON.stringify(reply), "from", params.label,
          "recipientStatus=", bState?.status);
        return reply;
      };
      await client.connect();
      // 凭据只走 ACP authenticate（与生产 createSuperClient 同形）。
      await client.authenticate({
        methodId: "openai-compatible",
        methodInfo: { apiKey: sensenova.apiKey, baseUrl: sensenova.baseUrl, modelName: sensenova.modelName },
      });
      return client;
    },
    childMcpServers: () => [toPeerMailboxConfig(peerServer)],
    mcpReady: async () => {},
    superStoreDir: () => storeDir,
    onSessionsChanged: (next) => {
      for (const s of next) {
        const last = statusLog[statusLog.length - 1];
        if (!last || last.label !== s.id || last.status !== s.status) {
          statusLog.push({ label: s.id, status: s.status, t: Date.now() });
        }
      }
    },
    onReport: () => {},
    currentModel: () => null,
    currentMainSessionId: () => MAIN_ID,
    integrationMode: () => "manual",
    maxConcurrentSessions: () => 2,
    maxAttempts: () => 1,
    log: {
      info: (m) => log("[mgr]", String(m).slice(0, 200)),
      warn: (m) => warn("[mgr]", String(m).slice(0, 200)),
      error: (m) => console.error("[probe]", redact(String(m)).slice(0, 200)),
    },
  });
  manager.mcpBrokerReadyTimeoutMs = 10_000;
  manager.mcpPresessionTimeoutMs = 5_000;
  manager.mcpReadyTimeoutMs = 5_000;

  async function waitStatus(id, wanted, timeoutMs = 240_000) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const s = manager.get(id);
      if (!s) throw new Error(`session ${id} vanished`);
      if (Array.isArray(wanted) ? wanted.includes(s.status) : s.status === wanted) return s;
      await new Promise((r) => setTimeout(r, 200));
    }
    return manager.get(id);
  }

  // === B：先派发，多步可观测工作 + 20s 等待保证与 A 重叠 ======================
  const B_TASK = [
    "You are worker B. Do these steps STRICTLY in order, one tool call per step. Do not skip or merge steps.",
    "STEP 1: Run exactly this shell command to wait ~20s: node -e \"setTimeout(()=>{},20000)\"",
    "STEP 2: Create a file b_step1.txt in your cwd containing exactly: STEP-1",
    "STEP 3: Read b_step1.txt back.",
    "STEP 4: Create a file b_step2.txt containing exactly: STEP-2",
    "STEP 5: Read b_step2.txt back.",
    "STEP 6: AT ANY MOMENT, if you receive a peer message containing a token that starts with PEERMARK-, you MUST immediately write that EXACT full token into a file named b_marker.txt using ONE tool call. Write only the token. Do NOT read b_marker.txt back. Do NOT print or repeat the token in your reasoning or final text.",
    "STEP 7: Create a file b_step3.txt containing exactly: STEP-3",
    "STEP 8: Reply with exactly: DONE",
  ].join("\n");
  const B = manager.spawn(
    { id: "probe-B", title: "接收方B", task: B_TASK },
    { isolation: "repo", runId: RUN_ID, wave: 0 },
  );
  const idB = B.id;
  log("spawned B id=", idB);

  // 等 B 真正 running 且已产出首个工具调用（确保它「在工作中」，且 cliSessionId 已建立）。
  let bReady = false;
  {
    const deadline = Date.now() + 120_000;
    while (Date.now() < deadline) {
      const s = manager.get(idB);
      const earliestTool = (events.get(idB) ?? []).find((e) => e.kind === "tool_call");
      if (s?.status === "running" && s?.cliSessionId && earliestTool) {
        bReady = true;
        log("B is running with tool activity; cliSessionId set. spawning A now.");
        break;
      }
      await new Promise((r) => setTimeout(r, 300));
    }
  }
  check("0 B 真正在运行中（running + cliSessionId + 已产出工具调用）", bReady,
    `status=${manager.get(idB)?.status} cliId=${!!manager.get(idB)?.cliSessionId} toolCalls=[${[...(toolCalls.get(idB) ?? [])].join(",")}]`);

  // === A：任务书不写 B 的 id，只要求从名册 [id: ...] 里读 toId ================
  const marker = "PEERMARK-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const A_TASK = [
    "You are sender A. Your FIRST action must be exactly one tool call: call peer_send.",
    "In your instructions there is a roster line titled '接收方B' shaped like '- 接收方B [id: <the-id>] ...'.",
    "Read that [id: ...] value from the roster and use it VERBATIM as peer_send.toId.",
    `Set peer_send.body to exactly: ${marker}`,
    "Do NOT guess, invent, or hardcode any id — take it only from the roster. Do not send to the main session.",
    "After the single peer_send call succeeds, reply with exactly: OK",
  ].join("\n");
  check("4a A 任务书未硬编码 B 的 id", !A_TASK.includes(idB),
    `A_TASK_has_idB=${A_TASK.includes(idB)} idB=${idB}`);
  const A = manager.spawn(
    { id: "probe-A", title: "发送方A", task: A_TASK },
    { isolation: "repo", runId: RUN_ID, wave: 0 },
  );
  const idA = A.id;
  log("spawned A id=", idA, "marker=", marker);

  // 等待投递发生（最多 200s），再等两端完成。
  {
    const deadline = Date.now() + 200_000;
    while (Date.now() < deadline && deliveryReplies.length === 0) {
      await new Promise((r) => setTimeout(r, 300));
    }
  }
  const aState = await waitStatus(idA, ["completed", "failed", "cancelled"], 240_000);
  const bState = await waitStatus(idB, ["completed", "failed", "cancelled"], 240_000);

  // --- 断言 1：deliverPeerMessage accepted=true --------------------------------
  const accepted = deliveryReplies.find((d) => d.reply?.accepted === true);
  check("1 deliverPeerMessage 返回 accepted=true（实时通道）", !!accepted,
    `deliveryReplies=${JSON.stringify(deliveryReplies.map((d) => ({ accepted: d.reply?.accepted, reason: d.reply?.reason, recipientStatus: d.bStatusAtCall })))}`);
  const deliveryT = accepted?.t ?? null;
  const bStatusAtDelivery = accepted?.bStatusAtCall ?? "(none)";
  check("1b 投递发生时收件人仍非终态（running/preparing）",
    !!accepted && ["running", "preparing"].includes(bStatusAtDelivery),
    `recipientStatusAtDelivery=${bStatusAtDelivery}`);
  check("1c onEnqueued 钩子确实触发（peer_send 落盘 → 宿主投递）",
    enqueued.some((e) => e.toId === idB && e.fromId === idA),
    `enqueued=${JSON.stringify(enqueued)}`);

  // --- 断言 2：B 运行中收到并反应（PEERMARK 出现在 completed 之前，且晚于投递）--
  const bEvents = events.get(idB) ?? [];
  const bCompleteT = statusLog.find((s) => s.label === idB && s.status === "completed")?.t ?? null;
  const markEvents = bEvents.filter((e) => {
    const blob = `${e.text ?? ""}${e.args ?? ""}${e.contentText ?? ""}${e.title ?? ""}`;
    return blob.includes(marker);
  });
  const firstMarkT = markEvents.length ? Math.min(...markEvents.map((e) => e.t)) : null;
  check("2 B 的可观测输出出现 PEERMARK", markEvents.length > 0,
    `markEvents=${markEvents.length}`);
  check("2b 注入发生在运行中（PEERMARK 时刻 > 投递 accepted 时刻，且 < B completed）",
    deliveryT !== null && firstMarkT !== null && bCompleteT !== null && firstMarkT > deliveryT && firstMarkT < bCompleteT,
    `deliveryT=${deliveryT} firstMarkT=${firstMarkT} bCompleteT=${bCompleteT} orderOk=${deliveryT !== null && firstMarkT !== null && bCompleteT !== null && firstMarkT > deliveryT && firstMarkT < bCompleteT}`);
  check("2c B 在收到消息时仍处于运行态（非启动注入）",
    bEvents.some((e) => e.t <= (firstMarkT ?? 0) && e.kind === "tool_call") && bStatusAtDelivery !== "completed",
    `earliestToolT=${bEvents.find((e) => e.kind === "tool_call")?.t ?? "(none)"} firstMarkT=${firstMarkT}`);

  // --- 断言 3：tool_call/tool_result 配对、B 正常 completed、无协议错误 --------
  const starts = new Set(bEvents.filter((e) => e.kind === "tool_call" && ["pending", "in_progress"].includes(e.status)).map((e) => e.toolCallId));
  const completes = new Set(bEvents.filter((e) => e.kind === "tool_call_update" && e.status === "completed").map((e) => e.toolCallId));
  const failed = new Set(bEvents.filter((e) => (e.status === "failed" || e.status === "error") && e.toolCallId).map((e) => e.toolCallId));
  const unpaired = [...starts].filter((id) => !completes.has(id));
  check("3 tool_call/tool_result 配对无错", starts.size > 0 && unpaired.length === 0 && failed.size === 0,
    `starts=${starts.size} completes=${completes.size} unpaired=[${unpaired.join(",")}] failed=[${[...failed].join(",")}]`);
  check("3b B 正常 completed", bState?.status === "completed",
    `B status=${bState?.status} lastError=${bState?.lastError?.message ?? "-"}`);
  const protoErr = [...(stderrSeen.get(idB) ?? []), ...(stderrSeen.get(idA) ?? [])].filter((l) => /protocol error|method not found|invalid request|malformed/i.test(l));
  check("3c 无协议错误", protoErr.length === 0, `protoErr=${JSON.stringify(protoErr.slice(0, 3))}`);

  // --- 断言 4：寻址端到端（A 用名册 id，未硬编码；peer_send toId 来自名册）------
  const aPrompt = promptsSeen.get(idA) ?? "";
  const rosterLine = aPrompt.split("\n").find((l) => l.includes("接收方B") && l.includes("[id:"));
  check("4b A 的真实任务书含名册行 [id: <idB>]", !!rosterLine && aPrompt.includes(`[id: ${idB}]`),
    `rosterLine="${(rosterLine ?? "(none)").slice(0, 200)}" hasExactId=${aPrompt.includes(`[id: ${idB}]`)}`);
  const aSendEvents = (events.get(idA) ?? []).filter((e) =>
    /peer_send/i.test(`${e.toolName ?? ""}${e.args ?? ""}`) && (e.args ?? "").includes(marker));
  const aSendToId = aSendEvents.map((e) => {
    try { return JSON.parse(e.args)?.toId; } catch { return undefined; }
  }).find((v) => v === idB);
  check("4c A 实际调用 peer_send 的 toId 来自名册（=idB）", !!aSendToId,
    `aSendEvents=${aSendEvents.length} toIds=${JSON.stringify(aSendEvents.map((e) => { try { return JSON.parse(e.args)?.toId; } catch { return "(parse-fail)"; } }))}`);
  // 名册渲染器真实输出佐证 id 可见（修复后名册行确实带 [id: ...]）。
  const rendered = describePeers([{ id: idB, title: "接收方B", task: "做一个独立任务", status: "running", wave: 0 }]);
  check("4d 名册渲染器真实输出带 [id: ...]（寻址修复已在位）", rendered.includes(`[id: ${idB}]`),
    `rendered="${redact(rendered).slice(0, 240)}"`);

  // --- 断言 5：不重复（同一条 PEERMARK 在 B 输出/落盘只出现一次）--------------
  const bMarkToolEvents = markEvents.filter((e) => e.kind === "tool_call" || e.kind === "tool_call_update");
  const observableCount = bEvents.reduce((n, e) => {
    const blob = `${e.text ?? ""}${e.args ?? ""}${e.contentText ?? ""}${e.title ?? ""}`;
    return n + blob.split(marker).length - 1;
  }, 0);
  let diskCount = 0;
  let diskText = "(no file)";
  try {
    const markerFile = path.join(manager.get(idB).isolation.path, "b_marker.txt");
    if (existsSync(markerFile)) {
      diskText = readFileSync(markerFile, "utf8");
      diskCount = diskText.split(marker).length - 1;
    }
  } catch (error) {
    diskText = `read-error: ${errorMessageLocal(error)}`;
  }
  check("5 PEERMARK 在 B 可观测输出中只出现一次", observableCount === 1 && bMarkToolEvents.length === 1,
    `observableCount=${observableCount} bMarkToolEvents=${bMarkToolEvents.length} markEventKinds=${JSON.stringify(markEvents.map((e) => e.kind))}`);
  check("5b b_marker.txt 落盘恰好一次该 token", diskCount === 1,
    `diskCount=${diskCount} content="${redact(diskText).trim().slice(0, 120)}"`);
  check("5c 同一 messageId 只 accepted 一次（loader 去重语义）",
    deliveryReplies.filter((d) => d.messageId === accepted?.messageId && d.reply?.accepted === true).length === 1,
    `acceptedCount=${deliveryReplies.filter((d) => d.reply?.accepted === true).length}`);

  // --- 信箱佐证：合法信封 + 发件人来自 token 反查 -----------------------------
  const mailboxFile = path.join(peerMailboxDir(storeDir), idB.replace(/[^A-Za-z0-9_-]/g, "-") + ".json");
  const envelopes = await readPeerMailbox(storeDir, idB);
  const env = envelopes.find((e) => e.body.includes(marker));
  check("6 信箱出现合法信封且 fromId 来自子会话 token 反查",
    !!env && env.toId === idB && env.fromId === idA && typeof env.messageId === "string" && Number.isInteger(env.seq),
    `path=${mailboxFile} env=${JSON.stringify(env ? { messageId: env.messageId, fromId: env.fromId, toId: env.toId, seq: env.seq, body: env.body } : null).slice(0, 260)}`);
  check("6b A 子会话也正常 completed", aState?.status === "completed",
    `A status=${aState?.status} lastError=${aState?.lastError?.message ?? "-"}`);
} catch (error) {
  console.error("[probe] FATAL:", redact(error?.stack ?? error));
  check("FATAL", false, redact(error?.message ?? error));
} finally {
  log("cleaning up…");
  for (const { client } of clients) { try { await client.dispose(); } catch {} }
  try { await manager?.dispose(); } catch {}
  try { await peerServer?.stop(); } catch {}
  cleanup();
}

function errorMessageLocal(error) {
  return error && typeof error === "object" ? String(error.message ?? error) : String(error);
}

const passed = results.filter((r) => r.ok).length;
const failed = results.filter((r) => !r.ok).length;
console.log(`\n[SUMMARY] pass=${passed} fail=${failed}`);
for (const r of results) console.log(`  ${r.ok ? "PASS" : "FAIL"}  ${r.name}`);
process.exit(failed === 0 ? 0 : 1);
