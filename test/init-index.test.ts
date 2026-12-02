import { describe, it, expect } from "vitest";
import {
  INIT_INDEX_SCHEMA_VERSION,
  INDEX_TOKEN_BUDGETS,
  makeModuleId,
  makeSymbolId,
  createAliasMap,
  registerAlias,
  registerRename,
  resolveAlias,
  serializeAliases,
  parseAliases,
  hashContent,
  fnv1a32,
  defaultContentHasher,
  computeInputFingerprint,
  diffIndexEntries,
  hasIndexChanges,
  sortAndDedupEntries,
  extractPointers,
  checkPointerReachability,
  checkManagedPointers,
  relativeIndexPointer,
  resolveIndexPointer,
  renderIndexReference,
  extractIndexReferences,
  checkIndexReferences,
  heuristicIndexTokens,
  estimateIndexTokens,
  estimateEntryTokens,
  estimateManifestTokens,
  checkTokenBudget,
  evaluateRootIndexBudget,
  evaluateCardOutputBudget,
  groupEntriesByTopDir,
  CARD_SECTION_TITLES,
  computeInDegreeMap,
  rankPathsByCentrality,
  topCentralityPaths,
  hasCentrality,
  missingCardSections,
  sanitizeCardPathRefs,
  parseManifest,
  migrateManifest,
  serializeManifest,
  parseIndexScopeConfig,
  computeIndexDrift,
  hasIndexDrift,
  emptyIndexScopeConfig,
  type InitIndexManifest,
  type InitIndexEntry,
} from "../shared/init-index.js";

function sampleManifest(): InitIndexManifest {
  return {
    version: INIT_INDEX_SCHEMA_VERSION,
    generatedAt: "2026-01-01T00:00:00.000Z",
    model: "test-model",
    inputFingerprint: "abc123",
    modules: [
      { id: "src/a.ts", path: "src/a.ts", hash: "h1" },
      { id: "src/b.ts", path: "src/b.ts", hash: "h2" },
    ],
    aliases: { "src/old.ts": "src/a.ts" },
    stats: { tokens: 42, calls: 1, cacheHitRate: 0.5, incomplete: false },
  };
}

describe("init-index manifest serialization & schema", () => {
  it("round-trips a manifest through serialize → parse", () => {
    const manifest = sampleManifest();
    const result = parseManifest(serializeManifest(manifest));
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.manifest).toEqual(manifest);
  });

  it("serialization is deterministic regardless of module order", () => {
    const manifest = sampleManifest();
    const reversed: InitIndexManifest = {
      ...manifest,
      modules: [...manifest.modules].reverse(),
    };
    expect(serializeManifest(reversed)).toBe(serializeManifest(manifest));
  });

  it("rejects an unknown newer schema version explicitly", () => {
    const future = JSON.stringify({ ...sampleManifest(), version: INIT_INDEX_SCHEMA_VERSION + 1 });
    const result = parseManifest(future);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe("unknown-version");
      expect(result.version).toBe(INIT_INDEX_SCHEMA_VERSION + 1);
    }
  });

  it("reports empty / invalid-json / invalid-shape degradation paths", () => {
    expect(parseManifest(null)).toMatchObject({ ok: false, reason: "empty" });
    expect(parseManifest("{not json")).toMatchObject({ ok: false, reason: "invalid-json" });
    expect(migrateManifest([1, 2, 3])).toMatchObject({ ok: false, reason: "invalid-shape" });
    expect(migrateManifest({ version: "one" })).toMatchObject({ ok: false, reason: "invalid-shape" });
  });

  it("migrates an older version: fills defaults and recomputes IDs by path", () => {
    const result = migrateManifest({
      version: 0,
      modules: [{ id: "bogus-id", path: "Src/Foo.ts", hash: "h" }],
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.manifest.version).toBe(INIT_INDEX_SCHEMA_VERSION);
      expect(result.manifest.modules[0]).toEqual({ id: "src/foo.ts", path: "Src/Foo.ts", hash: "h" });
      expect(result.manifest.stats).toEqual({ tokens: 0, calls: 0, cacheHitRate: 0, incomplete: false });
    }
  });
});

describe("init-index stable IDs & aliases", () => {
  it("derives a normalized, lowercase path-based module ID and symbol ID", () => {
    expect(makeModuleId("Src\\Foo.ts")).toBe("src/foo.ts");
    expect(makeModuleId("./src//Foo.ts")).toBe("src/foo.ts");
    expect(makeSymbolId("src/foo.ts", "run", "function")).toBe("src/foo.ts#run:function");
  });

  it("keeps the ID stable across a rename via the alias map", () => {
    const entries: InitIndexEntry[] = [{ id: "src/foo.ts", path: "src/foo.ts", hash: "h" }];
    const aliases = registerRename(createAliasMap(entries), "src/foo.ts", "src/bar.ts");
    expect(resolveAlias(aliases, "src/foo.ts")).toBe("src/foo.ts");
    expect(resolveAlias(aliases, "src/bar.ts")).toBe("src/foo.ts");
    expect(resolveAlias(aliases, "src/missing.ts")).toBeUndefined();
  });

  it("registerAlias is pure (does not mutate the input)", () => {
    const original: Record<string, string> = { "src/a.ts": "id-a" };
    const next = registerAlias(original, "src/b.ts", "id-b");
    expect(original).toEqual({ "src/a.ts": "id-a" });
    expect(next).toEqual({ "src/a.ts": "id-a", "src/b.ts": "id-b" });
  });

  it("alias table round-trips through serialization", () => {
    const aliases = { "src/z.ts": "id-z", "src/a.ts": "id-a" };
    const restored = parseAliases(serializeAliases(aliases));
    expect(restored).toEqual(aliases);
    expect(serializeAliases(restored)).toBe(serializeAliases(aliases));
    expect(parseAliases("bad json")).toEqual({});
  });
});

describe("init-index content hashing", () => {
  it("FNV-1a is deterministic, 8-hex, and changes with content", () => {
    const hash = hashContent("hello");
    expect(hash).toMatch(/^[0-9a-f]{8}$/);
    expect(hash).toBe(hashContent("hello"));
    expect(hash).toBe(defaultContentHasher("hello"));
    expect(hashContent("hello world")).not.toBe(hash);
    expect(fnv1a32("hello")).toBeGreaterThanOrEqual(0);
  });

  it("accepts an injected hasher and fingerprint is order-independent", () => {
    expect(hashContent("x", () => "custom")).toBe("custom");
    expect(computeInputFingerprint(["b", "a"])).toBe(computeInputFingerprint(["a", "b"]));
    expect(computeInputFingerprint(["a"])).toBe(hashContent("a"));
  });
});

describe("init-index incremental diff", () => {
  const previous: InitIndexEntry[] = [
    { id: "a", path: "a", hash: "1" },
    { id: "b", path: "b", hash: "1" },
    { id: "c", path: "c", hash: "1" },
  ];
  const current: InitIndexEntry[] = [
    { id: "b", path: "b", hash: "2" },
    { id: "c", path: "c", hash: "1" },
    { id: "d", path: "d", hash: "1" },
  ];

  it("classifies added / changed / removed / unchanged", () => {
    const diff = diffIndexEntries(previous, current);
    expect(diff.added).toEqual(["d"]);
    expect(diff.changed).toEqual(["b"]);
    expect(diff.removed).toEqual(["a"]);
    expect(diff.unchanged).toEqual(["c"]);
    expect(hasIndexChanges(diff)).toBe(true);
  });

  it("treats a rename (same id, new path) as changed", () => {
    const diff = diffIndexEntries(
      [{ id: "a", path: "src/old.ts", hash: "h" }],
      [{ id: "a", path: "src/new.ts", hash: "h" }],
    );
    expect(diff.changed).toEqual(["a"]);
    expect(diff.removed).toEqual([]);
    expect(diff.added).toEqual([]);
  });

  it("second diff against the same snapshot is all-unchanged (idempotent)", () => {
    const second = diffIndexEntries(current, current);
    expect(second.added).toEqual([]);
    expect(second.changed).toEqual([]);
    expect(second.removed).toEqual([]);
    expect(second.unchanged).toEqual(["b", "c", "d"]);
    expect(hasIndexChanges(second)).toBe(false);
  });
});

describe("init-index deterministic ordering & dedup", () => {
  it("sorts and dedups by id independent of input order", () => {
    const entries: InitIndexEntry[] = [
      { id: "b", path: "b", hash: "2" },
      { id: "a", path: "a", hash: "1" },
      { id: "a", path: "a", hash: "1" },
      { id: "a", path: "a-dup", hash: "9" },
    ];
    const expected: InitIndexEntry[] = [
      { id: "a", path: "a", hash: "1" },
      { id: "b", path: "b", hash: "2" },
    ];
    expect(sortAndDedupEntries(entries)).toEqual(expected);
    expect(sortAndDedupEntries([...entries].reverse())).toEqual(expected);
  });
});

describe("init-index pointer reachability", () => {
  it("extracts @-pointers from a managed block body", () => {
    expect(extractPointers("@root.md\n@modules/a.md\n@./modules//a.md\nplain text")).toEqual([
      "modules/a.md",
      "root.md",
    ]);
  });

  it("detects missing pointers and confirms reachable ones", () => {
    const block = "@root.md\n@modules/a.md\n@missing.md";
    const check = checkManagedPointers(block, ["root.md", "modules/a.md"]);
    expect(check.ok).toBe(false);
    expect(check.reachable).toEqual(["modules/a.md", "root.md"]);
    expect(check.missing).toEqual(["missing.md"]);
  });

  it("passes when every pointer is reachable", () => {
    const check = checkPointerReachability(["root.md", "modules/a.md"], ["root.md", "modules/a.md"]);
    expect(check.ok).toBe(true);
    expect(check.missing).toEqual([]);
    expect(check.reachable).toEqual(["modules/a.md", "root.md"]);
  });

  it("resolves pointers relative to the containing file's directory", () => {
    // root.md lives in .iflow/index/, groups/*.md in .iflow/index/groups/.
    expect(relativeIndexPointer(".iflow/index/root.md", ".iflow/index/modules/src/a.ts.md")).toBe(
      "modules/src/a.ts.md",
    );
    expect(relativeIndexPointer(".iflow/index/root.md", ".iflow/index/groups/src.md")).toBe(
      "groups/src.md",
    );
    expect(relativeIndexPointer(".iflow/index/groups/src.md", ".iflow/index/modules/a.ts.md")).toBe(
      "../modules/a.ts.md",
    );
    expect(relativeIndexPointer(".iflow/index/modules/src/a.ts.md", ".iflow/index/symbols.md")).toBe(
      "../../symbols.md",
    );
    expect(relativeIndexPointer("AGENTS.md", ".iflow/index/root.md")).toBe(".iflow/index/root.md");
    // Round-trip: resolveIndexPointer inverts relativeIndexPointer.
    const roundTrips: Array<[string, string]> = [
      [".iflow/index/root.md", ".iflow/index/modules/src/a.ts.md"],
      [".iflow/index/groups/src.md", ".iflow/index/modules/a.ts.md"],
      [".iflow/index/modules/src/a.ts.md", ".iflow/index/symbols.md"],
      ["AGENTS.md", ".iflow/index/root.md"],
    ];
    for (const [from, to] of roundTrips) {
      expect(resolveIndexPointer(from, relativeIndexPointer(from, to))).toBe(to);
    }
  });

  it("rejects a legacy workspace-relative @ pointer written inside a nested card", () => {
    const files = [".iflow/index/modules/src/a.ts.md", ".iflow/index/symbols.md"];
    // Correct: relative to root.md's directory.
    expect(checkPointerReachability(["modules/src/a.ts.md"], files, ".iflow/index/root.md").ok).toBe(
      true,
    );
    // Bug shape: workspace-relative pointer inside root.md resolves to a
    // doubled .iflow/index/.iflow/index/... path and MUST be reported missing.
    const doubled = checkPointerReachability(
      [".iflow/index/modules/src/a.ts.md"],
      files,
      ".iflow/index/root.md",
    );
    expect(doubled.ok).toBe(false);
    expect(doubled.missing).toEqual([".iflow/index/modules/src/a.ts.md"]);
    // The same legacy pointer inside a group file is also doubled.
    expect(
      checkPointerReachability([".iflow/index/modules/a.ts.md"], files, ".iflow/index/groups/src.md")
        .ok,
    ).toBe(false);
    // Correct group-relative pointer is reachable.
    expect(
      checkPointerReachability(["../modules/a.ts.md"], [".iflow/index/modules/a.ts.md"], ".iflow/index/groups/src.md")
        .ok,
    ).toBe(true);
  });
});

describe("init-index backtick index references (v4)", () => {
  it("renders a backticked plain-text path with no @ prefix", () => {
    expect(renderIndexReference(".iflow/index/root.md", ".iflow/index/modules/src/a.ts.md")).toBe(
      "`modules/src/a.ts.md`",
    );
    expect(renderIndexReference(".iflow/index/groups/src.md", ".iflow/index/modules/a.ts.md")).toBe(
      "`../modules/a.ts.md`",
    );
    expect(renderIndexReference(".iflow/index/modules/src/a.ts.md", ".iflow/index/symbols.md")).toBe(
      "`../../symbols.md`",
    );
    // The rendered reference must never carry an `@` (that would inline).
    expect(renderIndexReference("AGENTS.md", ".iflow/index/root.md")).not.toContain("@");
  });

  it("extracts only backticked index paths, never repo source paths or @ tokens", () => {
    const content = [
      "- shared/messages.ts — 3 symbols",
      "`modules/shared/messages.ts.md`",
      "- asset helper cites `prompts/asset-gen.md` (a repo source path, NOT an index ref)",
      "@modules/should-not-count.md",
      "`symbols.md` `deps.md`",
    ].join("\n");
    expect(extractIndexReferences(content)).toEqual([
      "deps.md",
      "modules/shared/messages.ts.md",
      "symbols.md",
    ]);
    // The `@` line is a pointer token, not a backtick reference — it is never
    // read as an index reference.
    expect(extractIndexReferences(content)).not.toContain("modules/should-not-count.md");
    // A pure v4 body (only backticked refs) yields no `@` pointers at all.
    expect(extractPointers("`modules/shared/messages.ts.md`\n`symbols.md`")).toEqual([]);
  });

  it("resolves backtick references relative to the containing file and reports missing", () => {
    const files = [".iflow/index/modules/src/a.ts.md", ".iflow/index/symbols.md"];
    const root = ["`modules/src/a.ts.md`", "`symbols.md`"].join("\n");
    expect(checkIndexReferences(root, files, ".iflow/index/root.md").ok).toBe(true);
    // A group file resolves `../modules/...` relative to its own directory.
    expect(
      checkIndexReferences("`../modules/a.ts.md`", [".iflow/index/modules/a.ts.md"], ".iflow/index/groups/src.md")
        .ok,
    ).toBe(true);
    // A workspace-relative path written inside root.md doubles and is missing.
    const doubled = checkIndexReferences("`.iflow/index/modules/a.ts.md`", files, ".iflow/index/root.md");
    expect(doubled.ok).toBe(false);
    expect(doubled.missing).toEqual([".iflow/index/modules/a.ts.md"]);
  });
});

describe("init-index token budget", () => {
  it("uses the CJK-aware heuristic formula", () => {
    expect(heuristicIndexTokens("a".repeat(100))).toBe(25);
    expect(heuristicIndexTokens("你好")).toBe(3);
    expect(estimateIndexTokens("")).toBe(0);
  });

  it("accepts an injected tokenizer and falls back when it throws", () => {
    expect(estimateIndexTokens("abc", () => 7)).toBe(7);
    expect(estimateIndexTokens("a".repeat(100), () => {
      throw new Error("boom");
    })).toBe(25);
  });

  it("enforces boundary values inclusively (estimate <= limit)", () => {
    const limit = INDEX_TOKEN_BUDGETS.rootIndex;
    expect(checkTokenBudget("rootIndex", limit).withinBudget).toBe(true);
    expect(checkTokenBudget("rootIndex", limit + 1).withinBudget).toBe(false);
    expect(checkTokenBudget("scanRead", "hello").limit).toBe(20_000);
    // Design §7: four semantic budgets, no "sum of all cards" budget.
    expect(INDEX_TOKEN_BUDGETS.llmWrite).toBe(8_000);
    expect(INDEX_TOKEN_BUDGETS.cardOutput).toBeGreaterThanOrEqual(2_000);
    expect(INDEX_TOKEN_BUDGETS.cardOutput).toBeLessThanOrEqual(4_000);
    expect(limit).toBeGreaterThanOrEqual(8_000);
    expect(limit).toBeLessThanOrEqual(12_000);
    expect(INDEX_TOKEN_BUDGETS.enrichmentTotal).toBe(12_000);
  });

  it("computes entry/index token estimates and checks the root/card caps", () => {
    expect(estimateEntryTokens({ id: "a", path: "a", hash: "h" })).toBeGreaterThan(0);
    expect(estimateManifestTokens(sampleManifest())).toBeGreaterThan(0);
    expect(evaluateRootIndexBudget(sampleManifest()).kind).toBe("rootIndex");
    expect(evaluateRootIndexBudget(sampleManifest()).withinBudget).toBe(true);
    expect(evaluateCardOutputBudget("# 卡片\n正文", () => 5).estimate).toBe(5);
    // A ~1200-token card used to fall back at the old 1K cap; it now fits.
    const larger = evaluateCardOutputBudget("a".repeat(4_800));
    expect(larger.estimate).toBe(1_200);
    expect(larger.withinBudget).toBe(true);
  });
});

describe("init-index root grouping (deterministic degradation)", () => {
  it("groups entries by top-level directory, sorted and deduplicated", () => {
    const entries: InitIndexEntry[] = [
      { id: "src/b.ts", path: "src/b.ts", hash: "h2" },
      { id: "docs/a.md", path: "docs/a.md", hash: "h1" },
      { id: "src/a.ts", path: "src/a.ts", hash: "h3" },
      { id: "src/a.ts", path: "src/a.ts", hash: "h3" },
      { id: "readme.md", path: "readme.md", hash: "h0" },
    ];
    const groups = groupEntriesByTopDir(entries);
    expect(groups).toEqual([
      { dir: "(root)", paths: ["readme.md"] },
      { dir: "docs", paths: ["docs/a.md"] },
      { dir: "src", paths: ["src/a.ts", "src/b.ts"] },
    ]);
    // Input order and duplicates cannot change the result.
    expect(groupEntriesByTopDir([...entries].reverse())).toEqual(groups);
  });
});

describe("init-index scope config (pure)", () => {
  it("treats an absent config as all-index", () => {
    expect(parseIndexScopeConfig(null)).toEqual({ config: { observe: [], exclude: [] }, issues: [] });
    expect(emptyIndexScopeConfig()).toEqual({ observe: [], exclude: [] });
  });

  it("parses valid observe/exclude globs", () => {
    const result = parseIndexScopeConfig('{"observe":["src/generated/**"],"exclude":["dist/"]}');
    expect(result.issues).toEqual([]);
    expect(result.config).toEqual({ observe: ["src/generated/**"], exclude: ["dist/"] });
  });

  it("rejects invalid JSON, bad shape, absolute paths and traversal", () => {
    expect(parseIndexScopeConfig("{nope").issues).toEqual(["invalid-json"]);
    expect(parseIndexScopeConfig('{"observe":"src"}').issues).toEqual(["invalid-shape"]);
    expect(parseIndexScopeConfig('{"exclude":["/etc/passwd"]}').issues).toEqual(["absolute-path"]);
    expect(parseIndexScopeConfig('{"observe":["src/../secret"]}').issues).toEqual(["traversal"]);
    expect(parseIndexScopeConfig('{"observe":["C:\\\\secret"]}').issues).toEqual(["absolute-path"]);
  });
});

describe("init-index drift diagnostics (pure)", () => {
  it("computes the four drift classes deterministically", () => {
    const entries: InitIndexEntry[] = [
      { id: "src/ok.ts", path: "src/ok.ts", hash: "h1" },
      { id: "src/stale.ts", path: "src/stale.ts", hash: "OLD" },
      { id: "src/gone.ts", path: "src/gone.ts", hash: "h3" },
    ];
    const drift = computeIndexDrift({
      entries,
      aliases: {},
      sourcePaths: ["src/stale.ts", "src/new.ts", "src/ok.ts"],
      sourceHashByPath: new Map([
        ["src/stale.ts", "NEW"],
        ["src/new.ts", "x"],
        ["src/ok.ts", "h1"],
      ]),
      cardIds: ["orphan.ts", "src/ok.ts"],
    });
    expect(drift).toEqual({
      missing: ["src/gone.ts"],
      orphan: ["orphan.ts"],
      stale: ["src/stale.ts"],
      unbaselined: ["src/new.ts"],
    });
    expect(hasIndexDrift(drift)).toBe(true);
    expect(hasIndexDrift({ missing: [], orphan: [], stale: [], unbaselined: [] })).toBe(false);
  });

  it("reports orphan cards through their remembered alias path", () => {
    const drift = computeIndexDrift({
      entries: [],
      aliases: { "src/old.ts": "src/old.ts" },
      sourcePaths: [],
      sourceHashByPath: new Map(),
      cardIds: ["src/old.ts"],
    });
    expect(drift.orphan).toEqual(["src/old.ts"]);
  });
});

describe("init-index observe scope serialization", () => {
  it("omits the implicit index scope but round-trips observe", () => {
    const manifest: InitIndexManifest = {
      ...sampleManifest(),
      modules: [
        { id: "src/a.ts", path: "src/a.ts", hash: "h1" },
        { id: "src/b.ts", path: "src/b.ts", hash: "h2", scope: "observe" },
      ],
    };
    const raw = serializeManifest(manifest);
    expect(raw).not.toContain('"scope": "index"');
    expect(raw).toContain('"scope": "observe"');
    const parsed = parseManifest(raw);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.manifest.modules[0]?.scope).toBeUndefined();
      expect(parsed.manifest.modules[1]?.scope).toBe("observe");
    }
  });

  it("counts a scope transition as a change in the incremental diff", () => {
    const before: InitIndexEntry[] = [{ id: "a", path: "a", hash: "h" }];
    const after: InitIndexEntry[] = [{ id: "a", path: "a", hash: "h", scope: "observe" }];
    expect(diffIndexEntries(before, after)).toMatchObject({ changed: ["a"], unchanged: [] });
  });
});

describe("init-index centrality ranking (pure)", () => {
  const edges = [
    { source: "src/a.ts", target: "src/hub.ts" },
    { source: "src/b.ts", target: "src/hub.ts" },
    { source: "src/c.ts", target: "src/util.ts" },
    { source: "src/hub.ts", target: "src/hub.ts" }, // self-edge must not count
  ];

  it("counts distinct incoming sources, excluding self and duplicate edges", () => {
    const degree = computeInDegreeMap([
      ...edges,
      { source: "src/a.ts", target: "src/hub.ts" }, // duplicate from same source
    ]);
    expect(degree.get("src/hub.ts")).toBe(2);
    expect(degree.get("src/util.ts")).toBe(1);
  });

  it("sorts by in-degree desc then path code-point order, independent of input order", () => {
    const paths = ["src/util.ts", "src/a.ts", "src/hub.ts", "src/z.ts"];
    const ranked = rankPathsByCentrality(paths, edges);
    // hub(2) → util(1) → a(0) → z(0), ties broken by path
    expect(ranked).toEqual(["src/hub.ts", "src/util.ts", "src/a.ts", "src/z.ts"]);
    expect(rankPathsByCentrality([...paths].reverse(), [...edges].reverse())).toEqual(ranked);
  });

  it("returns the requested top N, clamped", () => {
    const paths = ["src/util.ts", "src/a.ts", "src/hub.ts", "src/z.ts"];
    expect(topCentralityPaths(paths, edges, 2)).toEqual(["src/hub.ts", "src/util.ts"]);
    expect(topCentralityPaths(paths, edges, 0)).toEqual([]);
    expect(topCentralityPaths(paths, edges, 99)).toHaveLength(4);
  });

  it("falls back to pure path order when deps are empty or unusable", () => {
    const paths = ["src/z.ts", "src/a.ts", "src/b.ts"];
    expect(hasCentrality(paths, [])).toBe(false);
    expect(hasCentrality(paths, [{ source: "src/a.ts", target: "src/ghost.ts" }])).toBe(false);
    expect(rankPathsByCentrality(paths, [])).toEqual(["src/a.ts", "src/b.ts", "src/z.ts"]);
    expect(topCentralityPaths(paths, [], 2)).toEqual(["src/a.ts", "src/b.ts"]);
  });
});

describe("init-index FRAS card contract (pure)", () => {
  const validCard = [
    "# Module src/a.ts",
    "",
    "## Responsibility",
    "- run does work.",
    "",
    "## Coupled files",
    "- src/b.ts",
    "",
    "## Contract",
    "- run(x): number",
    "",
    "## Invariants",
    "- src/b.ts stays reachable.",
    "",
  ].join("\n");

  it("uses one canonical set of four English headings", () => {
    expect(CARD_SECTION_TITLES).toEqual([
      "Responsibility",
      "Coupled files",
      "Contract",
      "Invariants",
    ]);
    expect(missingCardSections(validCard)).toEqual([]);
    expect(missingCardSections(validCard.replace("## Invariants", "## Notes"))).toEqual([
      "Invariants",
    ]);
    expect(
      missingCardSections(validCard.replace("## Coupled files", "### Coupled files")),
    ).toEqual(["Coupled files"]);
  });

  it("strips unresolvable path refs but keeps the card and valid refs", () => {
    const content = validCard.replace("- src/b.ts", "- src/b.ts and ../fake.ts");
    const known = new Set(["src/b.ts"]);
    const result = sanitizeCardPathRefs(content, (path) => known.has(path));
    expect(result.content).toContain("- src/b.ts");
    expect(result.content).not.toContain("../fake.ts");
    expect(result.dropped).toContain("../fake.ts");
    // Unrelated sections are copied verbatim.
    expect(result.content).toContain("## Contract");
    expect(result.content).toContain("- run(x): number");
  });

  it("drops invariants with no path reference and bullets left with none", () => {
    const content = [
      "## Invariants",
      "- Always retries on error.",
      "- src/b.ts is a stable id source.",
      "- ghost.ts must exist.",
      "## Coupled files",
      "- src/b.ts",
    ].join("\n");
    const result = sanitizeCardPathRefs(content, (path) => path === "src/b.ts");
    expect(result.content).toContain("- src/b.ts is a stable id source.");
    expect(result.content).not.toContain("Always retries on error.");
    expect(result.content).not.toContain("ghost.ts");
    expect(result.dropped.some((entry) => entry.includes("Always retries on error."))).toBe(true);
    expect(result.dropped.some((entry) => entry.includes("ghost.ts"))).toBe(true);
  });
});
