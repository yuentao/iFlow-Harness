// 共享夹具：由 test/qq-service.test.ts 拆分而来，不含任何用例。
import type { InboundMessage } from "../src/qq/adapter/types.js";
import type { QqConfig } from "../src/qq/config.js";
import type { QqPendingUserInput } from "../src/qq/pending-users.js";
import { QqService, type QqServiceDispatchInput, type QqServiceHost } from "../src/qq/service.js";
import type { QqTaskEvent, QqTaskIndexEntry, QqTaskRecord, QqTaskStore } from "../src/qq/store.js";
import { isTerminalStatus, type QqTask, type QqTaskChannel, type QqTaskStatus } from "../shared/qq-task.js";


// ---------------------------------------------------------------------------
// 假 store（内存）
// ---------------------------------------------------------------------------

class MemoryStore {
  readonly records = new Map<string, QqTask>();
  readonly events: QqTaskEvent[] = [];
  /** pruneTasks 收到的保留天数（测试据此断言「prune 真的被调用」）。 */
  readonly pruneCalls: number[] = [];

  async saveTask(task: QqTaskRecord): Promise<void> {
    this.records.set(task.taskId, JSON.parse(JSON.stringify(task)) as QqTask);
  }

  async loadTask(taskId: string): Promise<QqTask | null> {
    const record = this.records.get(taskId);
    return record ? (JSON.parse(JSON.stringify(record)) as QqTask) : null;
  }

  /** 与 QqTaskStore 同规则：只删「终态 + 超过保留期」的记录。 */
  async pruneTasks(olderThanDays: number): Promise<{ deleted: string[]; skipped: string[] }> {
    this.pruneCalls.push(olderThanDays);
    const cutoff = Date.now() - olderThanDays * 24 * 60 * 60 * 1000;
    const deleted: string[] = [];
    for (const [taskId, task] of [...this.records]) {
      if (!isTerminalStatus(task.status) || task.updatedAt >= cutoff) continue;
      this.records.delete(taskId);
      deleted.push(taskId);
    }
    return { deleted, skipped: [] };
  }

  async listTasks(): Promise<QqTaskIndexEntry[]> {
    return [...this.records.values()]
      .map((task) => ({
        taskId: task.taskId,
        status: task.status,
        createdAt: task.createdAt,
        updatedAt: task.updatedAt,
        chatId: task.source.chatId,
        senderId: task.source.senderId,
      }))
      .sort((a, b) => b.updatedAt - a.updatedAt || a.taskId.localeCompare(b.taskId));
  }

  async appendEvent(event: QqTaskEvent): Promise<void> {
    this.events.push(event);
  }
}

// ---------------------------------------------------------------------------
// 假 host
// ---------------------------------------------------------------------------

interface DeliveredText {
  chatType: "private" | "group";
  chatId: string;
  text: string;
  replyToMsgId?: string;
  dedupeKey?: string;
}

interface HostFixture {
  host: QqServiceHost;
  delivered: DeliveredText[];
  notes: string[];
  dispatches: QqServiceDispatchInput[];
  cancels: string[];
  merges: string[];
  discards: string[];
  pendingUsers: QqPendingUserInput[];
  unbindCount: { value: number };
}

function makeHost(): HostFixture {
  const delivered: DeliveredText[] = [];
  const notes: string[] = [];
  const dispatches: QqServiceDispatchInput[] = [];
  const cancels: string[] = [];
  const merges: string[] = [];
  const discards: string[] = [];
  const pendingUsers: QqPendingUserInput[] = [];
  const unbindCount = { value: 0 };

  const host: QqServiceHost = {
    workspaceRoots: () => ["/ws"],
    dispatchTask: async (input) => {
      dispatches.push(input);
      return { superSessionId: "super-1", branch: "iflow/qq/test" };
    },
    cancelTask: async (id) => {
      cancels.push(id);
    },
    mergeTask: async (id) => {
      merges.push(id);
      return { ok: true, detail: "已合并" };
    },
    discardTask: async (id) => {
      discards.push(id);
      // 与 panel.ts 的 discard 端口同形：显式 ok:true 才是确认成功。
      return { ok: true };
    },
    readTaskOutcome: () => ({ summary: "完成", stopReason: "end_turn" }),
    deliver: async (msg) => {
      delivered.push({ ...msg });
      return { ok: true };
    },
    onPendingUser: (info) => {
      pendingUsers.push({ ...info });
    },
    unbindAccount: async () => {
      unbindCount.value += 1;
      return { ok: true, message: "已解绑" };
    },
    notify: (text) => {
      notes.push(text);
    },
  };

  return {
    host,
    delivered,
    notes,
    dispatches,
    cancels,
    merges,
    discards,
    pendingUsers,
    unbindCount,
  };
}

// ---------------------------------------------------------------------------
// 通用夹具
// ---------------------------------------------------------------------------

function makeConfig(overrides: Partial<QqConfig> = {}): QqConfig {
  return {
    enabled: true,
    allowedUsers: ["u1"],
    allowedGroups: ["g1"],
    workspace: "/ws",
    remotePolicy: "supervised",
    maxConcurrentTasks: 2,
    rateLimitPerMin: 6,
    resultDetail: "standard",
    autoMerge: false,
    ...overrides,
  };
}

interface ServiceFixture extends HostFixture {
  service: QqService;
  store: MemoryStore;
  config: QqConfig;
}

function makeService(options: {
  config?: Partial<QqConfig>;
  store?: MemoryStore;
  now?: () => number;
  monotonicNow?: () => number;
  taskRetentionDays?: number;
  onChanged?: () => void;
  deliveryRetryDelayMs?: number;
  /** 默认 child：本文件多数用例覆盖历史归档 child 任务的收尾路径。 */
  newTaskChannel?: QqTaskChannel;
  /** 显式注入的绑定者 openid（模拟 SecretStorage 可读）；不传即凭据不可达。 */
  binderOpenid?: string;
  /** 显式管理员白名单。 */
  adminOpenids?: readonly string[];
} = {}): ServiceFixture {
  const config = makeConfig(options.config);
  const fixture = makeHost();
  const store = options.store ?? new MemoryStore();
  const service = new QqService({
    config,
    store: store as unknown as QqTaskStore,
    host: fixture.host,
    now: options.now,
    newTaskChannel: options.newTaskChannel ?? "child",
    log: () => undefined,
    ...(options.monotonicNow ? { monotonicNow: options.monotonicNow } : {}),
    ...(options.taskRetentionDays !== undefined
      ? { taskRetentionDays: options.taskRetentionDays }
      : {}),
    ...(options.onChanged ? { onChanged: options.onChanged } : {}),
    ...(options.deliveryRetryDelayMs !== undefined
      ? { deliveryRetryDelayMs: options.deliveryRetryDelayMs }
      : {}),
    ...(options.binderOpenid !== undefined ? { binderOpenid: options.binderOpenid } : {}),
    ...(options.adminOpenids !== undefined ? { adminOpenids: options.adminOpenids } : {}),
  });
  return { ...fixture, service, store, config };
}

function inbound(overrides: Partial<InboundMessage> = {}): InboundMessage {
  return {
    chatType: "private",
    chatId: "u1",
    senderId: "u1",
    msgId: "m1",
    text: "/qq task 修一下这个问题",
    mentionsBot: false,
    attachments: [],
    timestamp: 0,
    ...overrides,
  };
}

/**
 * 归档夹具的时间基准：取「一分钟前」。
 *
 * `start()` 会按保留期清理超期终态任务，若夹具仍用 1000 这类纪元附近的时间，
 * 会被当成几十年前的归档删掉 —— 那不是这些用例要验证的行为。
 */
const SEED_BASE = Date.now() - 60_000;

function seedTask(
  taskId: string,
  status: QqTaskStatus,
  overrides: Partial<QqTask> = {},
): QqTask {
  return {
    taskId,
    idempotencyKey: `qqbot:${taskId}`,
    source: { chatType: "private", chatId: "u1", senderId: "u1", msgId: taskId },
    target: { workspace: "/ws" },
    payload: { prompt: `任务 ${taskId}`, attachments: [], contexts: [] },
    policy: { remotePolicy: "supervised", resultDetail: "standard" },
    status,
    createdAt: SEED_BASE,
    updatedAt: SEED_BASE,
    correlation: {},
    ...overrides,
  };
}

async function waitFor(check: () => boolean, timeoutMs = 2_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!check()) {
    if (Date.now() > deadline) throw new Error("waitFor 超时");
    await new Promise((resolve) => setTimeout(resolve, 2));
  }
}

/**
 * 任务摘要分片：结果回传只受「已受理任务」ack 影响，其余投递都是摘要分片
 * （`chunkQqText` 切开的后续片段不以「QQ 任务」开头，只按前缀过滤会漏掉）。
 */
function summaryChunks(fixture: ServiceFixture): string[] {
  return fixture.delivered
    .filter((item) => !item.text.startsWith("已受理任务"))
    .map((item) => item.text);
}

function lastTask(fixture: ServiceFixture): QqTask {
  const summary = fixture.service.listTasks()[0];
  if (!summary) throw new Error("没有任务");
  const task = fixture.service.getTask(summary.taskId);
  if (!task) throw new Error(`任务 ${summary.taskId} 不在内存中`);
  return task;
}

const APPROVAL_CODE_PATTERN = /\/qq approve \S+ (\d{4})/u;

const LONG_OPENID = "D754D2240C503C2ABE2B236DC1E78D11";

/** 启动一个真正处于 running 的任务（dispatchTask 挂起），返回服务夹具。 */
async function startRunningTask(
  options: Parameters<typeof makeService>[0],
  superSessionId: string,
): Promise<ServiceFixture> {
  const f = makeService(options);
  f.host.dispatchTask = async (input) => {
    f.dispatches.push(input);
    // 与真实宿主一致：派发时把子会话 id 回填到共享任务对象上。
    input.task.correlation.superSessionId = superSessionId;
    return new Promise<never>(() => undefined);
  };
  await f.service.handleInboundMessage(inbound({ msgId: `run-${superSessionId}` }));
  // 等 dispatchTask 已登记：宿主在派发回调里同步回填 correlation，只等 running
  // 会在两者之间抢跑，导致 stop/refresh 读不到 superSessionId（真实宿主不会）。
  await waitFor(() => f.dispatches.length === 1 && lastTask(f).status === "running");
  return f;
}

export { MemoryStore, makeHost, makeConfig, makeService, inbound, SEED_BASE, seedTask, waitFor, summaryChunks, lastTask, APPROVAL_CODE_PATTERN, LONG_OPENID, startRunningTask, type HostFixture, type ServiceFixture, type DeliveredText };
