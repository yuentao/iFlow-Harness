/**
 * ACP (Agent Client Protocol) wire types, aligned with the schema used by
 * iFlow CLI's `--experimental-acp` mode (verified in M0 against CLI 0.5.19).
 * iFlow-specific extensions are marked with `// iFlow extension`.
 */

// ---------------------------------------------------------------------------
// Method names
// ---------------------------------------------------------------------------

export const AcpMethods = {
  initialize: "initialize",
  authenticate: "authenticate",
  newSession: "session/new",
  loadSession: "session/load",
  prompt: "session/prompt",
  cancel: "session/cancel",
  setMode: "session/set_mode",
  setModel: "session/set_model",
  setThink: "session/set_think", // iFlow extension (verify on wire)
  // iFlow extension (方案D, vendored fork): push the effective context window
  // (tokensLimit) after a hot model switch. `session/set_model` only renames
  // the model — it never recomputes the CLI's cached tokensLimit that
  // getTokensLimit()/JR() use for auto-compression thresholds.
  setTokensLimit: "session/set_tokens_limit",
  // iFlow extension (agent-cancel-refactor Mod in the vendored fork): stop a
  // single SubAgent by its wire agentId; answers {stopped, reason?}.
  cancelAgent: "_iflow/agent/cancel",
  // iFlow extension (mcp-status-refactor Mod in the vendored fork): per-server
  // MCP connection state + tool/prompt declarations; answers McpStatusReport.
  mcpStatus: "_iflow/mcp/status",
  // iFlow extension (peer-delivery Mod in the vendored fork): deliver one
  // queued peer envelope into a RUNNING child session between turns. The
  // client sends this on the SAME ACP connection as `session/prompt`; the Mod
  // queues the envelope and the next turn appends it as a plain user text
  // block. Missing Mod → -32601 → client answers {accepted:false,unsupported}.
  deliverPeerMessage: "_iflow/peer/deliver",
  // Agent → Client
  sessionUpdate: "session/update",
  requestPermission: "session/request_permission",
  readTextFile: "fs/read_text_file",
  writeTextFile: "fs/write_text_file",
  userQuestions: "_iflow/user/questions", // iFlow extension (probed, CLI 0.5.19)
  exitPlanMode: "_iflow/plan/exit", // iFlow extension (probed, CLI 0.5.19)
} as const;

// ---------------------------------------------------------------------------
// Client → Agent: iFlow peer delivery (vendored-fork Mod)
// ---------------------------------------------------------------------------

/** The envelope already persisted in the host's peer mailbox (same shape on wire). */
export interface PeerDeliveryEnvelope {
  messageId: string;
  fromId: string;
  toId: string;
  seq: number;
  ts: number;
  body: string;
}

export interface PeerDeliveryRequest {
  sessionId: string;
  envelope: PeerDeliveryEnvelope;
}

/**
 * Reply of the CLI-side Mod. `accepted:true` means the envelope is queued for
 * the next turn; the host then marks it delivered in the mailbox. Any negative
 * answer leaves the mailbox intact so the A 案 startup/retry injection still
 * has it. `unsupported` is synthesized by the client on -32601 (no Mod).
 */
export interface PeerDeliveryResponse {
  accepted: boolean;
  reason?: "not_found" | "disabled" | "duplicate" | "out_of_order" | "too_large" | "unsupported" | string;
}

// ---------------------------------------------------------------------------
// Client → Agent: initialize / authenticate
// ---------------------------------------------------------------------------

export interface ClientCapabilities {
  fs?: {
    readTextFile?: boolean;
    writeTextFile?: boolean;
  };
  terminal?: boolean;
}

export interface InitializeRequest {
  protocolVersion: number;
  clientCapabilities?: ClientCapabilities;
}

export interface AuthMethod {
  id: string;
  name: string;
  description: string | null;
  _meta?: unknown;
}

export interface AgentInfo {
  name: string;
  title: string;
  version?: string;
}

export interface PromptCapabilities {
  image?: boolean;
  audio?: boolean;
  embeddedContext?: boolean;
}

export interface AgentCapabilities {
  loadSession?: boolean;
  promptCapabilities?: PromptCapabilities;
}

export interface InitializeResponse {
  protocolVersion: number;
  /** True when the CLI's persisted credentials are valid (observed on wire, M0). */
  isAuthenticated?: boolean;
  agentCapabilities: AgentCapabilities;
  authMethods: AuthMethod[];
  agentInfo?: AgentInfo;
  _meta?: unknown;
}

export interface AuthenticateRequest {
  methodId: string;
  methodInfo?: {
    apiKey?: string;
    baseUrl?: string;
    modelName?: string;
  };
}

export interface AuthenticateResponse {
  methodId: string;
  userId?: string;
  userName?: string;
  avatar?: string;
  email?: string;
}

// ---------------------------------------------------------------------------
// Client → Agent: session lifecycle
// ---------------------------------------------------------------------------

export interface McpServerEnvVar {
  name: string;
  value: string;
}

export interface McpServerStdio {
  name?: string;
  type?: "stdio";
  command: string;
  args?: string[];
  env?: McpServerEnvVar[];
  cwd?: string;
}

/**
 * Remote MCP server (probed against the vendored CLI bundle's ACP zod schema:
 * `type: enum(["stdio","sse","http","streamable-http"])`, `url` / `httpUrl`,
 * and `headers` as `Record<string,string>` — NOT the `{name,value}[]` shape
 * `env` uses). A `url` without `type` is treated as legacy SSE by the CLI.
 */
export interface McpServerRemote {
  name?: string;
  type: "http" | "sse" | "streamable-http";
  url?: string;
  httpUrl?: string;
  headers?: Record<string, string>;
}

export type McpServer = McpServerStdio | McpServerRemote;

export interface NewSessionRequest {
  cwd: string;
  mcpServers: McpServer[];
  sessionId?: string;
  agents?: AgentDefinition[]; // iFlow extension
  hooks?: Record<string, unknown[]>; // iFlow extension
  commands?: unknown[]; // iFlow extension
  settings?: SessionSettings; // iFlow extension
}

export interface AgentDefinition {
  agentType: string;
  name: string;
  description?: string;
  whenToUse?: string;
  allowedTools?: string[];
  systemPrompt?: string;
  model?: string;
}

export interface SessionSettings {
  system_prompt?: string;
  append_system_prompt?: string;
  permission_mode?: string;
  max_turns?: number;
  allowed_tools?: string[];
  disallowed_tools?: string[];
  add_dirs?: string[];
  [key: string]: unknown;
}

export interface SessionMode {
  id: string;
  name: string;
  kind?: "smart" | "yolo" | "plan" | "default" | string;
  description?: string | null;
}

export interface SessionModeState {
  currentModeId: string;
  availableModes: SessionMode[];
}

export interface ModelInfo {
  id: string;
  name: string;
  description?: string;
  capabilities?: { thinking?: boolean };
}

export interface SlashCommand {
  name: string;
  description?: string | null;
  input?: { hint: string } | null;
  _meta?: { scope?: "project" | "global" | string; altName?: string[] };
}

export interface NewSessionMeta {
  models?: {
    currentModelId: string;
    availableModels: ModelInfo[];
  };
  availableCommands?: SlashCommand[];
  availableAgents?: unknown[];
  availableSkills?: SkillInfo[];
  availableMcpServers?: unknown[];
}

/**
 * One skill reported by the CLI's SkillScanner (probed, CLI 0.5.19):
 * `session/new` carries `_meta.availableSkills` — the skill's frontmatter
 * `name` (NOT its directory name), its description and where it came from.
 * The global set wins over a project skill of the same name.
 */
export interface SkillInfo {
  name: string;
  description?: string | null;
  scope?: string;
}

export interface NewSessionResponse {
  sessionId: string;
  modes?: SessionModeState;
  _meta?: NewSessionMeta;
}

// ---------------------------------------------------------------------------
// Client → Agent: prompt
// ---------------------------------------------------------------------------

export type ContentBlock =
  | { type: "text"; text: string; _meta?: unknown }
  | { type: "image"; data: string; mimeType: string; _meta?: unknown }
  | { type: "audio"; data: string; mimeType: string; _meta?: unknown }
  | { type: "resource_link"; uri: string; name: string; _meta?: unknown }
  | { type: "resource"; resource: unknown; _meta?: unknown };

export interface PromptRequest {
  sessionId: string;
  prompt: ContentBlock[];
}

export type StopReason = "end_turn" | "max_tokens" | "max_turn_requests" | "refusal" | "cancelled" | string;

/** iFlow extension (acp-usage-report-refactor Mod, CLI 0.5.19 fork): the FINAL
 * model request's input-token count for the turn — exactly the context the
 * model carried when the turn ended (system prompt + tool schemas + history +
 * this turn's tool I/O), which the host's transcript fold undercounts because
 * it only sees transcript blocks. Authoritative replacement for the occupancy
 * bar's `contextUsed`. Absent when the Mod is missing or the gateway never
 * emitted usage (BYOK proxies often swallow `stream_options.include_usage`) —
 * the host then keeps estimating.
 *
 * `cachedReadTokens` / `completionTokens` ride the SAME Mod at zero extra cost:
 * the gateway's raw `usage` object already carries them (fork bundle offset
 * 3172990 maps `usage.prompt_tokens`/`usage.completion_tokens` verbatim into
 * `usageMetadata`, and cache hits come as `prompt_cache_hit_tokens` on the
 * DeepSeek/Kimi shape or `cache_read_input_tokens` on the Anthropic shape).
 * They stay optional because the currently shipped Mod build emits only the
 * scalar — the host degrades wherever a field is missing.
 *
 * **Convention (pinned, fork bundle):** `lastRequestInputTokens` is the raw
 * gateway `prompt_tokens`, which ALREADY counts cache-hit tokens. The host
 * must NOT add `cachedReadTokens` on top of it. (The fork's own
 * `saveUsageMetadata` — bundle offset 3166865 — does add
 * `cache_creation_input_tokens + cache_read_input_tokens` onto
 * `prompt_tokens`; that is the Anthropic-shaped generator path and never
 * reaches this ACP field, but it is why the CLI's OWN compression figures
 * double-count for gateways that fold cache into `prompt_tokens`.) */
export interface TurnUsageReport {
  lastRequestInputTokens: number;
  /** Prompt tokens served from the prompt cache — already inside
   * `lastRequestInputTokens`, billed at the cheaper cached rate. Absent =
   * gateway/Mod silent. */
  cachedReadTokens?: number;
  /** The final request's generated tokens (reasoning/thinking tokens
   * included where the gateway folds them into `completion_tokens`). Absent
   * = gateway/Mod silent. */
  completionTokens?: number;
}

export interface PromptResponse {
  stopReason: StopReason;
  /** iFlow extension — see TurnUsageReport. */
  usage?: TurnUsageReport;
}

// ---------------------------------------------------------------------------
// Agent → Client: session/update notifications
// ---------------------------------------------------------------------------

export type ToolKind = "read" | "edit" | "delete" | "move" | "search" | "execute" | "think" | "fetch" | "other" | string;

export type ToolCallStatus = "pending" | "in_progress" | "completed" | "failed";

export interface ToolLocation {
  path: string;
  line?: number | null;
}

export type ToolContent =
  | { type: "content"; content: ContentBlock }
  | { type: "diff"; path: string; oldText?: string | null; newText?: string };

export interface ToolCallBase {
  toolCallId: string;
  toolName?: string;
  title?: string;
  kind?: ToolKind;
  status?: ToolCallStatus;
  locations?: ToolLocation[];
  content?: ToolContent[];
  /** iFlow extension (probed, CLI 0.5.19 bundle): the tool dispatch emits the
   * raw tool parameters on `tool_call_update(in_progress)` (`args: s`). MCP
   * tools never carry structured diffs on the wire, so this is the only
   * source of their edit content. */
  args?: unknown;
  _meta?: unknown;
  agentId?: string; // iFlow extension (probed, CLI 0.5.19 bundle): SubAgent adapter events carry the agent's id here
}

export type SessionUpdate =
  | { sessionUpdate: "user_message_chunk"; content: ContentBlock }
  // iFlow extension (probed, CLI 0.5.19 bundle): the SubAgent adapter stamps
  // agentId on nested chunk events too.
  | ({ sessionUpdate: "agent_message_chunk"; content: ContentBlock; agentId?: string })
  | ({ sessionUpdate: "agent_thought_chunk"; content: ContentBlock; agentId?: string })
  | ({ sessionUpdate: "tool_call" } & ToolCallBase)
  | ({ sessionUpdate: "tool_call_update" } & ToolCallBase)
  | { sessionUpdate: "plan"; entries: PlanEntry[] }
  | { sessionUpdate: "available_commands_update"; availableCommands: SlashCommand[] }
  | { sessionUpdate: "current_mode_update"; currentModeId: string };

export interface PlanEntry {
  content: string;
  priority?: "high" | "medium" | "low";
  status?: "pending" | "in_progress" | "completed";
}

export interface SessionNotification {
  sessionId: string;
  update: SessionUpdate;
  agentId?: string; // iFlow: SubAgent lifecycle events carry an agentId
}

// ---------------------------------------------------------------------------
// Agent → Client: requests the extension host must answer
// ---------------------------------------------------------------------------

export type PermissionOptionKind = "allow_once" | "allow_always" | "reject_once" | "reject_always";

export interface PermissionOption {
  optionId: string;
  name: string;
  kind: PermissionOptionKind;
}

export interface RequestPermissionRequest {
  sessionId: string;
  toolCall: ToolCallBase;
  options: PermissionOption[];
}

export type RequestPermissionResponse = {
  outcome: { outcome: "selected"; optionId: string } | { outcome: "cancelled" };
};

export interface ReadTextFileRequest {
  sessionId: string;
  path: string;
  line?: number;
  limit?: number;
}

export interface ReadTextFileResponse {
  content: string;
}

export interface WriteTextFileRequest {
  sessionId: string;
  path: string;
  content: string;
}

// ---------------------------------------------------------------------------
// Agent → Client: iFlow extensions (probed, CLI 0.5.19)
// ---------------------------------------------------------------------------

/** One selectable option of an `ask_user_question` question. */
export interface UserQuestionOption {
  label: string;
  description: string;
}

/** One question the `ask_user_question` tool asks the user. */
export interface UserQuestion {
  /** The complete question text (ends with a question mark). */
  question: string;
  /** Very short chip label (max 12 chars); ALSO the answers map key. */
  header: string;
  options: UserQuestionOption[];
  multiSelect: boolean;
}

/**
 * Params of the agent→client `_iflow/user/questions` request, raised by the
 * `ask_user_question` tool. The client's response MUST be
 * `{answers: Record<header, label | label[]>}` — the CLI reads `s.answers`
 * directly and formats it into the tool's functionResponse (a missing key
 * means "no answer"; the CLI throws when `answers` itself is absent).
 */
export interface UserQuestionsRequest {
  sessionId: string;
  questions: UserQuestion[];
}

export interface UserQuestionsResponse {
  answers: Record<string, string | string[]>;
}

/** Params of the agent→client `_iflow/plan/exit` request (Plan mode approval). */
export interface ExitPlanModeRequest {
  sessionId: string;
  plan: string;
}

export interface ExitPlanModeResponse {
  approved: boolean;
  reason?: string;
}

/**
 * Reply of the client→agent `_iflow/mcp/status` request (mcp-status-refactor
 * Mod, iFlow extension). Mirrors what the CLI's own `/mcp list` renders in the
 * TUI: per-server connection state from the `Djt` map `vk()` writes (the same
 * source the slash command reads via `Ese(name)`), the discovery state (`Rjt()`,
 * bE: not_started/in_progress/completed), tool + prompt counts, and the tool
 * DECLARATIONS (name/description/schema — `/mcp list schema` prints
 * `parametersJsonSchema ?? parameters`, the same pick the loader makes) so a
 * client can show a detail view and estimate the context the server injects.
 * `error`/`errorKind` come from the k2n connect-failure catch site (upstream
 * only console.errors the text, so the capture point is the only source).
 * `available:false` (with `reason` disabled/no_config/no_loader/probe_failed)
 * means the Mod is missing or opted out — the client degrades to no indicator.
 *
 * NOTE (2026-11-18): the reply comes from the queried session's own CLI
 * process. The main panel session is spawned with a process-level sentinel
 * that disables every MCP server, so its report is always empty; status
 * queries must target a Super Agent child session (or the host-side shared
 * broker) instead.
 */
export interface McpStatusReport {
  available: boolean;
  reason?: "disabled" | "no_config" | "no_loader" | "probe_failed" | string;
  discoveryState?: "not_started" | "in_progress" | "completed" | "unknown" | string;
  servers: Record<string, McpServerStatusView>;
}

export interface McpServerStatusView {
  status: "connected" | "connecting" | "disconnected";
  toolCount: number;
  promptCount: number;
  tools: McpToolView[];
  prompts: McpPromptView[];
  disabled?: boolean;
  blocked?: boolean;
  error?: string;
  errorKind?: "spawn_failed" | "timeout" | "protocol_error" | "network_error" | "unknown" | string;
}

export interface McpToolView {
  name: string;
  description?: string;
  /** Parameter schema as the CLI sees it (JSON-Schema or the legacy
   * declaration shape). Absent when the tool carries none. */
  schema?: unknown;
  /** Schema dropped over the loader's 4MB per-server budget (frame-cap guard). */
  schemaOmitted?: boolean;
}

export interface McpPromptView {
  name: string;
  description?: string;
}
