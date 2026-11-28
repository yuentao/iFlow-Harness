import path from "node:path";
import { readFileSync } from "node:fs";
import { defineConfig } from "vitest/config";

/** Mirrors the esbuild `loader: { ".md": "text" }` contract used by the host bundle. */
const mdAsText = {
  name: "iflow-md-text",
  enforce: "pre" as const,
  load(id: string) {
    const file = id.replace(/\?.*$/, "");
    if (!file.endsWith(".md")) return null;
    return `export default ${JSON.stringify(readFileSync(file, "utf8"))};`;
  },
};

export default defineConfig({
  plugins: [mdAsText],
  resolve: {
    alias: [
      { find: /^vscode$/, replacement: path.resolve(import.meta.dirname, "test/vscode-stub.ts") },
    ],
  },
  test: {
    include: ["test/**/*.test.{ts,tsx}"],
    // 全局超时 10s：并发（maxWorkers=4）+ 覆盖率插桩负载下，jsdom 用例冷启动
    // 可能超过 5s，5s 会造成假红（实测全量并发下一次 5000ms 超时失败，单跑却 951ms 通过）。
    // 不设到 20s 以上，保留快速失败能力。
    testTimeout: 10_000,
    hookTimeout: 10_000,
    // 固定 worker 并发上限：默认每文件 spawn 一个 worker（约 249 个），
    // Windows 上偶发 worker 启动超时导致文件假红。限制到 4 个同时存活的
    // worker，保留默认 per-file 隔离（禁止 --no-isolate，会让 vi.mock 跨文件泄漏）。
    // Vitest 4+ 已移除 poolOptions，顶层 maxWorkers 才是有效的并发上限。
    maxWorkers: 4,
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov"],
      include: ["src/**/*.ts", "shared/**/*.ts", "webview/src/**/*.{ts,tsx}"],
      exclude: [
        "dist/**",
        "node_modules/**",
        "test/**",
        "**/*.test.{ts,tsx}",
        "**/*.d.ts",
      ],
      // 阈值随覆盖率提升逐步上调：当前设为略低于实测基线
      // （lines 80.79 / functions 77.27 / statements 77.95 / branches 71.7），
      // 各取整后向下留 2-3 个百分点，确保当前 CI 不打红。
      thresholds: {
        lines: 78,
        functions: 74,
        statements: 75,
        branches: 68,
      },
    },
  },
});