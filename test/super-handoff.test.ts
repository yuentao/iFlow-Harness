import { describe, expect, it } from "vitest";
import {
  buildSuperReportPrompt,
  fromPersistedSuperSession,
  parseSuperHandoff,
  SUPER_BOARD_HANDOFF_MAX_ITEMS,
  SUPER_HANDOFF_FENCE_LANG,
  toPersistedSuperSession,
  toSuperBoardSession,
  type PersistedSuperSession,
  type SuperHandoff,
  type SuperReport,
  type SuperSessionUi,
} from "../shared/super-agent.js";

function session(overrides: Partial<SuperSessionUi> = {}): SuperSessionUi {
  return {
    id: "1",
    title: "child",
    task: "do the task",
    status: "completed",
    isolation: { kind: "git_worktree", path: "/tmp/wt", branch: "b", baseRef: "abc" },
    createdAt: 1000,
    updatedAt: 1000,
    reports: [],
    ...overrides,
  };
}

function fence(body: string): string {
  return `\`\`\`${SUPER_HANDOFF_FENCE_LANG}\n${body}\n\`\`\``;
}

const ready: SuperReport = { state: "ready", summary: "done", at: 1000 };

describe("parseSuperHandoff · 容错解析 super-handoff fenced 块", () => {
  it("合法块：四个字段全部解析", () => {
    const handoff = parseSuperHandoff(
      fence(
        '{"summary":"改写完成","artifacts":["a.ts","b.ts"],"openItems":["补测试"],"decisions":["用 X 而非 Y"]}',
      ),
    );
    expect(handoff).toEqual({
      summary: "改写完成",
      artifacts: ["a.ts", "b.ts"],
      openItems: ["补测试"],
      decisions: ["用 X 而非 Y"],
    });
  });

  it("块被其它文本包围（前后都有正文）仍能识别", () => {
    const text = [
      "先说人话报告。",
      fence('{"summary":"ok","artifacts":["c.ts"]}'),
      "块后面还有一句。",
    ].join("\n");
    expect(parseSuperHandoff(text)).toEqual({ summary: "ok", artifacts: ["c.ts"] });
  });

  it("字段缺省：只保留出现的字段", () => {
    expect(parseSuperHandoff(fence('{"artifacts":["only"]}'))).toEqual({ artifacts: ["only"] });
    expect(parseSuperHandoff(fence('{"summary":"just summary"}'))).toEqual({
      summary: "just summary",
    });
  });

  it("非 JSON / 解析结果不是对象：返回 undefined，不抛错", () => {
    expect(parseSuperHandoff(fence("not json"))).toBeUndefined();
    expect(parseSuperHandoff(fence("[1,2,3]"))).toBeUndefined();
    expect(parseSuperHandoff(fence("null"))).toBeUndefined();
    expect(() => parseSuperHandoff(fence("{broken"))).not.toThrow();
  });

  it("没有 super-handoff 块（含其它语言的代码块）：返回 undefined", () => {
    expect(parseSuperHandoff("plain answer with no block")).toBeUndefined();
    expect(parseSuperHandoff("```ts\nconst a = 1;\n```")).toBeUndefined();
    expect(parseSuperHandoff("```super-agent\n{}\n```")).toBeUndefined();
  });

  it("多个块：取最后一个能解析出对象的（跳过中间的非法块）", () => {
    const text = [
      fence('{"summary":"first"}'),
      fence("not json"),
      fence('{"summary":"last","decisions":["D"]}'),
    ].join("\ntext between\n");
    expect(parseSuperHandoff(text)).toEqual({ summary: "last", decisions: ["D"] });
  });

  it("类型不符的字段被忽略，数组里的非字符串项被过滤", () => {
    const handoff = parseSuperHandoff(
      fence('{"summary":42,"artifacts":["a",2,null,"b"],"openItems":"not an array"}'),
    );
    expect(handoff).toEqual({ artifacts: ["a", "b"] });
  });

  it("空对象块是合法交接（全字段缺省），不是解析失败", () => {
    expect(parseSuperHandoff(fence("{}"))).toEqual({});
  });

  it("开栏后缀（```super-handoff json）也能识别", () => {
    const text = "```super-handoff json\n{\"summary\":\"with suffix\"}\n```";
    expect(parseSuperHandoff(text)).toEqual({ summary: "with suffix" });
  });

  it("异常输入不抛错", () => {
    expect(() => parseSuperHandoff(null as unknown as string)).not.toThrow();
    expect(parseSuperHandoff(null as unknown as string)).toBeUndefined();
    expect(parseSuperHandoff("")).toBeUndefined();
  });
});

describe("结构化交接 · 持久化往返与旧归档兼容", () => {
  it("toPersistedSuperSession / fromPersistedSuperSession 往返一致", () => {
    const handoff: SuperHandoff = {
      summary: "完成迁移",
      artifacts: ["shared/super-agent.ts"],
      openItems: ["跑全量测试"],
      decisions: ["新增可选字段以兼容旧归档"],
    };
    const s = session({ status: "completed", handoff });
    const persisted = toPersistedSuperSession(s);
    expect(persisted.handoff).toEqual(handoff);
    expect(fromPersistedSuperSession(persisted).handoff).toEqual(handoff);
  });

  it("旧归档没有 handoff 字段：读回为 undefined，不报错", () => {
    const record: PersistedSuperSession = toPersistedSuperSession(session({ status: "completed" }));
    delete (record as { handoff?: SuperHandoff }).handoff;
    expect(() => fromPersistedSuperSession(record)).not.toThrow();
    expect(fromPersistedSuperSession(record).handoff).toBeUndefined();
  });
});

describe("结构化交接 · 汇报提示词与看板投影", () => {
  it("buildSuperReportPrompt 转述交接事实（summary / artifacts / openItems / decisions）", () => {
    const s = session({
      handoff: {
        summary: "换了解析器",
        artifacts: ["a.ts", "b.ts"],
        openItems: ["补文档"],
        decisions: ["选宽松解析"],
      },
    });
    const prompt = buildSuperReportPrompt([{ session: s, report: ready }]);
    expect(prompt).toContain("structured handoff:");
    expect(prompt).toContain("summary: 换了解析器");
    expect(prompt).toContain("artifacts: a.ts | b.ts");
    expect(prompt).toContain("openItems: 补文档");
    expect(prompt).toContain("decisions: 选宽松解析");
  });

  it("没有交接的汇报逐字不含 handoff 段（向后兼容）", () => {
    const prompt = buildSuperReportPrompt([{ session: session(), report: ready }]);
    expect(prompt).not.toContain("structured handoff:");
  });

  it("交接超长：截断并标注，提示词不被撑爆", () => {
    const s = session({ handoff: { summary: "X".repeat(4000), artifacts: ["a.ts".repeat(500)] } });
    const prompt = buildSuperReportPrompt([{ session: s, report: ready }]);
    expect(prompt).toContain("…[truncated]");
    const body = prompt.split("structured handoff: ")[1]?.split("\n")[0] ?? "";
    expect(body.length).toBeLessThanOrEqual(1200);
  });

  it("看板投影以可选字段暴露 handoff；无交接时逐字节不变", () => {
    const withoutHandoff = session();
    expect(toSuperBoardSession(withoutHandoff)).toBe(withoutHandoff);

    const withHandoff = session({ handoff: { summary: "s", artifacts: ["a"] } });
    const projected = toSuperBoardSession(withHandoff);
    expect(projected.handoff).toEqual({ summary: "s", artifacts: ["a"] });
    expect(projected).toBe(withHandoff);
  });

  it("看板投影裁剪超长交接数组，且原会话不被改动", () => {
    const artifacts = Array.from({ length: SUPER_BOARD_HANDOFF_MAX_ITEMS + 5 }, (_, i) => `f${i}.ts`);
    const s = session({ handoff: { artifacts } });
    const projected = toSuperBoardSession(s);
    expect(projected.handoff?.artifacts).toHaveLength(SUPER_BOARD_HANDOFF_MAX_ITEMS);
    expect(s.handoff?.artifacts).toHaveLength(SUPER_BOARD_HANDOFF_MAX_ITEMS + 5);
  });
});
