import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it, expect } from "vitest";

/**
 * 设置声明与 nls 一致性的「全覆盖」回归锁（针对陷阱 #14：空设置 / 文案漂移）。
 *
 * 与 `qq-settings-declared.test.ts` 的分工（采用覆盖全部项的方案 b）：
 * - QQ 专项钉住 9 个 iflow.qq.* 设置的**精确契约值**（type/default/range/enum 的具体值、
 *   文案措辞），是纵向的专项锁；
 * - 本测试钉住全部 59 个 iflow.* 设置的**结构完整性 + 双语 nls 键集合一致性 + 引用可达性**，
 *   是横向的全局锁。「两份 bundle 互为翻译键集合一致」本质上是全局不变量，必须覆盖含 QQ
 *   键的整份 bundle 才真正有效，因此 QQ 项在两边都出现是可接受的冗余：两边检查的维度不同，
 *   不会因同一原因同时失效而互相掩盖。
 *
 * 只读磁盘上的 package.json / 两份 nls，不依赖 VSCode 运行时。新增设置项时必须同步更新
 * ALL_KEYS 快照并补齐两份 nls，否则本测试会红——这是刻意的回归锁，不是可自动放过的软检查。
 */

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const pkg = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8")) as {
  contributes: { configuration: { properties: Record<string, SettingSchema> } };
};
const en = JSON.parse(readFileSync(path.join(root, "package.nls.json"), "utf8")) as Record<string, string>;
const zh = JSON.parse(readFileSync(path.join(root, "package.nls.zh-cn.json"), "utf8")) as Record<string, string>;

interface SettingSchema {
  type: string;
  default?: unknown;
  minimum?: number;
  maximum?: number;
  enum?: string[];
  enumDescriptions?: string[];
  description?: string;
  markdownDescription?: string;
}

/** 全部 iflow.* 配置的键快照。增删设置项须显式更新这里并同步两份 nls。 */
const ALL_KEYS: string[] = [
  "iflow.nodePath",
  "iflow.warmStart",
  "iflow.soundFeedback",
  "iflow.auroraIntensity",
  "iflow.theme",
  "iflow.uiFontSize",
  "iflow.uiDensity",
  "iflow.restoreLastSession",
  "iflow.autoOpenPanel",
  "iflow.efficiencyMode",
  "iflow.language",
  "iflow.superAgent.integration",
  "iflow.superAgent.maxConcurrent",
  "iflow.superAgent.maxAttempts",
  "iflow.superAgent.dependencyPolicy",
  "iflow.superAgent.fullTrust",
  "iflow.superAgent.keepWorktree",
  "iflow.superAgent.maxWorktrees",
  "iflow.superAgent.defaultWorkspace",
  "iflow.superAgent.childToolAllowlist",
  "iflow.superAgent.childMcpServerAllowlist",
  "iflow.superAgentProfile",
  "iflow.superAgentModel",
  "iflow.qq.enabled",
  "iflow.qq.allowedUsers",
  "iflow.qq.allowedGroups",
  "iflow.qq.workspace",
  "iflow.qq.remotePolicy",
  "iflow.qq.maxConcurrentTasks",
  "iflow.qq.rateLimitPerMin",
  "iflow.qq.resultDetail",
  "iflow.qq.autoMerge",
  "iflow.osNotifications",
  "iflow.contextWindowOverrides",
  "iflow.costTable",
  "iflow.thinkingModelRules",
  "iflow.autoTitle",
  "iflow.nextStepSuggestions",
  "iflow.autoCompressOnIdle",
  "iflow.autoMemoryCapture",
  "iflow.memoryExtractTimeoutSeconds",
  "iflow.memoryMaintenanceEnabled",
  "iflow.memoryMaintenanceIntervalDays",
  "iflow.memoryMaintenanceIdleMinutes",
  "iflow.memoryMaintenanceGlobalTokenBudget",
  "iflow.memoryMaintenanceProjectTokenBudget",
  "iflow.memoryMaintenanceTotalTokenBudget",
  "iflow.memoryMaintenanceStrategy",
  "iflow.nextStepTimeoutSeconds",
  "iflow.compressTimeoutSeconds",
  "iflow.autoCompressThresholdPercent",
  "iflow.checkpoints",
  "iflow.checkpointMaxFiles",
  "iflow.checkpointMaxFileMB",
  "iflow.checkpointDir",
  "iflow.checkpointMaxTurns",
  "iflow.checkpointMaxSizeMB",
  "iflow.initIndex.enabled",
  "iflow.initIndex.tokenBudget",
];

const nlsKey = (raw: string): string => {
  expect(raw.startsWith("%") && raw.endsWith("%"), `应使用 %key% 占位: ${raw}`).toBe(true);
  return raw.slice(1, -1);
};

/** 一个配置项引用的全部 nls 键：description（或 markdownDescription）+ enumDescriptions。 */
const nlsKeysOf = (schema: SettingSchema): string[] => {
  const keys = [nlsKey(schema.description ?? schema.markdownDescription ?? "")];
  for (const raw of schema.enumDescriptions ?? []) keys.push(nlsKey(raw));
  return keys;
};

const assertNlsPresent = (key: string): void => {
  expect(typeof en[key], `英文 nls 缺少 ${key}`).toBe("string");
  expect(en[key]!.trim().length, `英文 nls 的 ${key} 为空`).toBeGreaterThan(0);
  expect(typeof zh[key], `中文 nls 缺少 ${key}`).toBe("string");
  expect(zh[key]!.trim().length, `中文 nls 的 ${key} 为空`).toBeGreaterThan(0);
};

// ---------------------------------------------------------------------------
// src/**/*.ts 静态读取扫描（陷阱 #14：声明了却零引用的空设置）
// ---------------------------------------------------------------------------

/**
 * 显式 allowlist：声明了、但**不通过本扫描可识别的 VSCode 配置读取路径**拿值的设置。
 * 每条必须写明理由；新增前先确认没有隐藏的读取点（否则等于给空设置开后门）。
 *
 * 当前为空：59 个声明设置全部在 `src/` 有可达读取点——直读
 * `getConfiguration("iflow").get("<key>")`、封装函数实参（readUserSetting / setting /
 * timeoutSeconds / ...）、或 QQ 段常量 + `QQ_SETTING_KEYS` 数组。
 *
 * 反面示例（不要当作豁免理由）：`readCliSettings` 读的是 `~/.iflow/settings.json`
 * 的 CLI 字段（tokensLimit / baseUrl / language / ...），那是 CLI 自己的配置，
 * 与 `iflow.*` 的 VSCode 声明设置不是同一层；它不能证明一个声明设置被读取。
 */
const SETTINGS_READ_ALLOWLIST: Record<string, string> = {};

const srcRoot = path.join(root, "src");

/** 递归枚举 src/ 下所有 .ts（不扫 webview / test / shared / vendor）。 */
function collectTsFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...collectTsFiles(full));
    else if (entry.isFile() && entry.name.endsWith(".ts")) files.push(full);
  }
  return files;
}

const SOURCE_FILES = collectTsFiles(srcRoot);

interface SettingScan {
  /** 完整 iflow.* 键 → 读取证据（文件:行 + 形态）。 */
  reads: Map<string, string[]>;
  /** 代码读取但 manifest 未声明的键 → 证据（反向对账）。 */
  undeclared: Map<string, string[]>;
}

const addEvidence = (map: Map<string, string[]>, key: string, evidence: string): void => {
  const existing = map.get(key);
  if (existing) existing.push(evidence);
  else map.set(key, [evidence]);
};

/** 精确匹配被引号包裹的字面量，避免 "theme" 命中 "iflow.theme" 之类的更大串。 */
const hasQuotedLiteral = (text: string, literal: string): boolean =>
  text.includes(`"${literal}"`) || text.includes(`'${literal}'`) || text.includes("`" + literal + "`");

/** 封装调用实参形态：`(`, 可选空白/泛型, `"<key>"`。只认调用点，避免注释或无关
 *  字面量把「声明了却没实现」的空设置误判成已读。 */
const hasCallLiteral = (text: string, literal: string): boolean => {
  const escaped = literal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`\\(\\s*(?:<[^>]*>)?["']${escaped}["']`).test(text);
};

/**
 * 扫描源码，聚合「实际读取」的 iflow.* 键集合。识别四种形态：
 *  1. `getConfiguration("iflow.<key>")`             —— 完整键字面量；
 *  2. `getConfiguration("iflow") ... .get("<key>")` —— 相对键直读（含跨行链式调用）；
 *  3. `getConfiguration(SECTION_CONST)`             —— 段常量（如 QQ_CONFIG_SECTION），
 *     其相对子键来自同文件的字面量（QQ_SETTING_KEYS 数组 / section.get(key) 循环）；
 *  4. 封装函数实参里的相对键字面量                  —— 绝大多数设置走 readUserSetting /
 *     setting / timeoutSeconds / stringList 等封装，字面量在调用点、终点才是一次
 *     `getConfiguration("iflow").get(key)`。这里以「相对键作为**调用实参**字面量
 *     在 src/ 出现」作为可达性判据（只枚举声明键的相对形式，不会产生反向误报；
 *     也不把注释或无关字符串当作读取证据）。
 *
 * `getConfiguration("iflow.qq")` 这类段前缀本身不是设置，不当作键读取，
 * 而是登记为段前缀交给形态 3 解析。
 */
function scanSourceReads(files: readonly string[], declaredKeys: readonly string[]): SettingScan {
  const reads = new Map<string, string[]>();
  const undeclared = new Map<string, string[]>();
  const declaredSet = new Set<string>(declaredKeys);
  const sectionPrefixes = new Set<string>();

  const record = (key: string, evidence: string): void => {
    addEvidence(declaredSet.has(key) ? reads : undeclared, key, evidence);
  };
  const location = (file: string, text: string, index: number, form: string): string => {
    const line = text.slice(0, index).split("\n").length;
    return `${path.relative(root, file).replace(/\\/g, "/")}:${line} (${form})`;
  };

  for (const file of files) {
    const text = readFileSync(file, "utf8");

    // 形态 1：完整键字面量。段前缀（iflow.qq）单独登记，不记为键读取。
    for (const match of text.matchAll(/getConfiguration\(\s*["'](iflow\.[A-Za-z0-9_.-]+)["']\s*\)/g)) {
      const key = match[1]!;
      const where = location(file, text, match.index ?? 0, "getConfiguration(\"iflow.<key>\")");
      if (declaredKeys.some((declared) => declared.startsWith(`${key}.`))) sectionPrefixes.add(key);
      else record(key, where);
    }

    // 形态 2：getConfiguration("iflow") 之后（允许跨行 / 泛型）的 .get("<相对键>")。
    // 间隙不允许出现另一个 getConfiguration、分号或花括号，避免跨语句错配。
    for (const match of text.matchAll(
      /getConfiguration\(\s*["']iflow["']\s*\)((?:(?!getConfiguration)[^;{}]){0,200}?)\.get(?:<[^>]*>)?\(\s*["']([A-Za-z0-9_.-]+)["']/g,
    )) {
      record(`iflow.${match[2]!}`, location(file, text, match.index ?? 0, "getConfiguration(\"iflow\").get(\"<key>\")"));
    }

    // 形态 3：段常量（const NAME = "iflow.<prefix>"），被 getConfiguration(NAME) 使用。
    const constantSections = new Map<string, string>();
    for (const match of text.matchAll(/(?:const|let)\s+([A-Za-z_$][\w$]*)\s*=\s*["'](iflow\.[A-Za-z0-9_.-]+)["']/g)) {
      constantSections.set(match[1]!, match[2]!);
    }
    for (const match of text.matchAll(/getConfiguration\(\s*([A-Za-z_$][\w$]*)\s*\)/g)) {
      const section = constantSections.get(match[1]!);
      if (section) sectionPrefixes.add(section);
    }

    // 形态 3 的子键解析 + 形态 4 的封装实参：同一文件只读一遍。
    const rel = path.relative(root, file).replace(/\\/g, "/");
    for (const prefix of sectionPrefixes) {
      for (const key of declaredKeys) {
        if (!key.startsWith(`${prefix}.`)) continue;
        const suffix = key.slice(prefix.length + 1);
        if (hasQuotedLiteral(text, suffix)) {
          addEvidence(reads, key, `${rel} (getConfiguration("${prefix}") + "${suffix}")`);
        }
      }
    }
    for (const key of declaredKeys) {
      const relative = key.slice("iflow.".length);
      if (hasCallLiteral(text, relative)) addEvidence(reads, key, `${rel} (wrapper call "${relative}")`);
    }
  }

  return { reads, undeclared };
}

const declaredSettingKeys = Object.keys(pkg.contributes.configuration.properties).filter((key) =>
  key.startsWith("iflow."),
);
const scan = scanSourceReads(SOURCE_FILES, declaredSettingKeys);

describe("设置声明与 src 实际读取对账（陷阱 #14 空设置回归锁）", () => {
  it("静态扫描覆盖 src/**/*.ts（不扫 webview / test / shared / vendor）", () => {
    expect(SOURCE_FILES.length).toBeGreaterThan(0);
    expect(SOURCE_FILES.every((file) => file.startsWith(srcRoot))).toBe(true);
  });

  it("每个声明的 iflow.* 设置在 src/ 都有真实读取点（未读且未列入 allowlist 即失败）", () => {
    const zeroRef = declaredSettingKeys.filter(
      (key) => !scan.reads.has(key) && !Object.prototype.hasOwnProperty.call(SETTINGS_READ_ALLOWLIST, key),
    );
    expect(
      zeroRef,
      `声明了但 src/ 零引用（空设置，陷阱 #14）：\n${zeroRef.map((key) => `  ${key}`).join("\n")}`,
    ).toEqual([]);
  });

  it("src/ 读取的 iflow.* 键必须已在 manifest 声明（反向对账）", () => {
    const undeclared = [...scan.undeclared.keys()];
    expect(
      undeclared,
      `代码读取了未声明的键：\n${undeclared
        .map((key) => `  ${key} ← ${scan.undeclared.get(key)!.slice(0, 3).join(", ")}`)
        .join("\n")}`,
    ).toEqual([]);
  });

  it("allowlist 中的键必须仍未被静态扫描命中（防止豁免腐化）", () => {
    const stale = Object.keys(SETTINGS_READ_ALLOWLIST).filter((key) => scan.reads.has(key));
    expect(stale, `这些键已被扫描命中，请从 allowlist 移除：${stale.join(", ")}`).toEqual([]);
  });
});

describe("设置声明与 nls 一致性守卫（全部 iflow.* 配置）", () => {
  const props = pkg.contributes.configuration.properties;
  const declared = Object.keys(props).filter((k) => k.startsWith("iflow."));

  it("声明的 iflow.* 配置项与快照一致（增删须显式更新 ALL_KEYS）", () => {
    expect([...declared].sort()).toEqual([...ALL_KEYS].sort());
  });

  it.each(ALL_KEYS)("%s 声明了合法的 type", (key) => {
    const schema = props[key];
    expect(schema, `${key} 未声明`).toBeTruthy();
    expect(["boolean", "string", "number", "array", "object"]).toContain(schema!.type);
  });

  it("每个配置项都声明了 default（防止声明了却无默认值的空设置）", () => {
    for (const key of declared) {
      expect(Object.prototype.hasOwnProperty.call(props[key]!, "default"), `${key} 缺少 default`).toBe(true);
    }
  });

  it("数值项的 minimum / default / maximum 自洽", () => {
    for (const key of declared) {
      const schema = props[key]!;
      if (schema.type !== "number") continue;
      expect(typeof schema.minimum, `${key} 缺少 minimum`).toBe("number");
      expect(typeof schema.default, `${key} 的 default 非数值`).toBe("number");
      expect(schema.default as number).toBeGreaterThanOrEqual(schema.minimum!);
      // 部分 checkpoint 数值项只设 minimum、无 maximum，因此 maximum 是可选护栏。
      if (schema.maximum !== undefined) {
        expect(schema.minimum!).toBeLessThanOrEqual(schema.maximum);
        expect(schema.default as number).toBeLessThanOrEqual(schema.maximum);
      }
    }
  });

  it("枚举项 enum 非空且无重复；若声明 enumDescriptions 则与 enum 等长且都是 nls 键", () => {
    for (const key of declared) {
      const schema = props[key]!;
      if (!schema.enum) continue;
      expect(schema.enum.length, `${key} 的 enum 为空`).toBeGreaterThan(0);
      expect(new Set(schema.enum).size, `${key} 的 enum 有重复值`).toBe(schema.enum.length);
      // 现存多数 enum 项（theme / uiFontSize / language 等）只有 enum、没有逐项解释，
      // 故不强制「有 enum 必有 enumDescriptions」；一旦声明则必须结构正确。
      if (schema.enumDescriptions) {
        expect(schema.enumDescriptions, `${key} 的 enumDescriptions 长度`).toHaveLength(schema.enum.length);
        for (const raw of schema.enumDescriptions) nlsKey(raw);
      }
    }
  });

  it.each(ALL_KEYS)("%s 的 description 用 %%key%% 占位且中英 nls 均非空", (key) => {
    const schema = props[key]!;
    assertNlsPresent(nlsKey(schema.description ?? schema.markdownDescription ?? ""));
  });

  it("每个 enumDescription 的 nls 键在中英两份 bundle 都存在且非空", () => {
    const keys = new Set<string>();
    for (const key of declared) {
      for (const raw of props[key]!.enumDescriptions ?? []) keys.add(nlsKey(raw));
    }
    expect(keys.size, "至少应有枚举项的逐项解释 nls 键").toBeGreaterThan(0);
    for (const key of keys) assertNlsPresent(key);
  });

  it("两份 nls bundle 的键集合互为一致（整份 + iflow.configuration.* 子集）", () => {
    expect([...Object.keys(en)].sort()).toEqual([...Object.keys(zh)].sort());
    const enConf = Object.keys(en).filter((k) => k.startsWith("iflow.configuration."));
    const zhConf = Object.keys(zh).filter((k) => k.startsWith("iflow.configuration."));
    expect(enConf.sort()).toEqual(zhConf.sort());
  });

  it("配置引用的 nls 键加 configuration.title 恰好覆盖全部 iflow.configuration.* 键", () => {
    const referenced = new Set<string>();
    for (const key of declared) {
      for (const nls of nlsKeysOf(props[key]!)) referenced.add(nls);
    }
    // configuration.title 由 contributes.configuration.title 引用，而非某个 setting 的 description。
    referenced.add("iflow.configuration.title");
    const confKeys = Object.keys(en).filter((k) => k.startsWith("iflow.configuration."));
    expect([...referenced].sort()).toEqual(confKeys.sort());
  });
});
