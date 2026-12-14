#!/usr/bin/env node
// Vendor the iFlow CLI into the repo at vendor/iflow-cli so the packaged
// VSIX works out-of-the-box on machines WITHOUT a globally installed CLI.
//
// Runtime resolution stays unchanged (see src/acp/cli-locator.ts):
// resolveVendoredEntry hard-resolves vendor/iflow-cli/bundle/entry.js; there is
// no probing / fallback chain to an externally installed CLI.
//
// Pruning is NOT guesswork — every pruned item below was verified against
// CLI 0.5.19 on 2026-09-11 by running the full ACP flow (initialize →
// newSession → set_mode/set_model/set_think probe → streamed prompt) with
// `npm run harness` against the pruned copy. Everything pruned serves the
// interactive TUI only (pseudo-terminal, devtools, terminal image rendering);
// the ACP headless path never touches it. Re-run `npm run harness` after any
// PRUNE change; the actual vendored size is printed by this script each run
// (old 182.7MB→39.3MB figures were for an earlier CLI version).
//
// Usage: node scripts/vendor-cli.mjs [--force]
//        node scripts/vendor-cli.mjs (--version <v> | --from <tgz> | --from-dir <dir>) [--force]
//   (no source flags)  DEFAULT since 2026-11-15: vendor from the COMMITTED
//                      in-repo fork snapshot at vendor/iflow-fork. CI only
//                      checks out this repo: no sibling ../iflow-fork, no env
//                      vars, no npm registry. Override IFLOW_VENDOR_FORK_DIR
//                      to point at a newer local fork checkout. The snapshot
//                      carries the injected *-loader.cjs Mod bundles, so the
//                      registry is NOT consulted by default.
//   --version   opt back into the npm registry path and pin a version
//   --from      use a local .tgz instead of `npm pack` (offline/air-gapped)
//   --from-dir  vendor from an INSTALLED CLI directory (e.g. a newer local
//               fork checkout); the dir already has node_modules, so npm
//               install is skipped.
//   --force     re-copy even if vendor/iflow-cli already matches the version
//
// 开发期同步新 Mod(2026-11-15 迁入 in-repo 快照后):
//   1. 在外部 fork checkout 注入新 Mod —— 注入本体在 bundle/iflow.js
//      与 bundle/*-loader.cjs(含 super-agent-loader.cjs / memory-scope-loader.cjs,
//      数量随 Mod 增删漂移,别写死数字),不在 bundle/entry.js;
//      iFlowMods 的 apply-patch.mjs 要求锚点唯一 + round-trip 校验。
//   2. IFLOW_VENDOR_FORK_DIR=<新 fork> 或 `npm run vendor:cli -- --from-dir
//      <新 fork> --force` 生成 vendor/iflow-cli(裁剪产物)。
//   3. 把裁剪产物同步回 vendor/iflow-fork/(去掉嵌套 .gitignore)并提交 ——
//      它才是 CI / 运行期的默认源,是产物快照,不是 Mod 源码仓库。
//   4. `npm run harness` 对裁剪副本跑完整 ACP 流程验收(改 PRUNE 清单尤其
//      必须,见 AGENTS.md 陷阱 #21)。
//   例外(脚本后注入的 Mod):`oauth-strip-loader.cjs` / `telemetry-strip-loader.cjs`
//   / `internal-host-strip-loader.cjs` / `mcp-status-loader.cjs`(与下方 PATCH_LOADERS
//   一致)的注入不写进快照,而由本脚本的 applyLoaderPatches() 在拷贝后按各自导出的
//   PATCHES 表做「锚点唯一 + sentinel round-trip」校验后注入;快照里的
//   iflow.js 保持上游原文,方便核对。锚点漂移时 vendoring 直接硬失败。
//   --force 不可省:版本号可能仍是 0.5.19-custom.12,幂等检查只比
//   package.json version,同版本 ≠ 同内容(Mod 注入可不 bump 版本)。
//   reverse/ 属分析工作区(reverse/iflow.readable.js ~23 万行可读化产物 +
//   ANALYSIS.md 行号地图 + map.mjs 指纹重扫),用来给 minified bundle 定位
//   唯一插入锚点:未随迁移进仓库,也不进 VSIX(PRUNE_DIRS 含 reverse,
//   2026-09-11 npm run harness 实测背书);CI / 运行期只要裁剪产物。

import { execFileSync } from "node:child_process";
import { chmodSync, cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { mkdtempSync, rmSync as rmDir } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const VENDOR_DIR = path.join(REPO_ROOT, "vendor", "iflow-cli");
// Default rule configs the custom loaders read from ~/.iflow/. All top-level
// *.json files are synced EXCEPT the denylist below: settings.json /
// iflow_accounts.json / oauth_creds* carry credentials and must never be
// synced or shipped; model-preferences.json is CLI user state. New rule
// configs dropped into ~/.iflow/ are picked up with zero changes here —
// the loaders treat a missing config as optional anyway.
const DEFAULTS_SRC = path.join(REPO_ROOT, "scripts", "iflow-defaults");
const DEFAULTS_OUT = path.join(REPO_ROOT, "vendor", "iflow-defaults");
const SYNC_DEFAULT_DENYLIST = [
  "settings.json",
  "iflow_accounts.json",
  "model-preferences.json",
];
const isSyncDenied = (name) =>
  SYNC_DEFAULT_DENYLIST.some((d) => name === d) || name.startsWith("oauth_creds");

/**
 * Default source (2026-11-15): the PRUNED in-repo fork snapshot at
 * vendor/iflow-fork. CI's plain actions/checkout@v4 gets everything it needs:
 * no sibling ../iflow-fork checkout, no env vars, no npm registry. The
 * snapshot carries the customized bundle/iflow.js plus every injected
 * *-loader.cjs Mod; the published @yuentao npm scope still lags behind.
 * IFLOW_VENDOR_FORK_DIR / --from-dir point at a newer external fork checkout,
 * --from uses a local tarball, --version opts back into the npm registry.
 */
const IN_REPO_FORK_DIR = path.join(REPO_ROOT, "vendor", "iflow-fork");
const NPM_PACKAGE = "@yuentao/iflow-cli";

// Directories/files pruned from the package, relative to the package root.
// `reverse/` exists only in a fork-checkout source (--from-dir path): it is
// the deobfuscation workspace (reverse/*.readable.js ~230k lines + ANALYSIS.md),
// never required at CLI runtime and must never ship in the VSIX.
const PRUNE_DIRS = ["scripts", "reverse"];
const PRUNE_GLOBS = (bundleDir) =>
  readdirSync(bundleDir)
    .filter((name) => name.endsWith(".vsix"))
    .map((name) => path.join(bundleDir, name));

// node_modules packages pruned, with the probed rationale for each.
const PRUNE_PKGS = [
  "node-pty", // 62.6MB pseudo-terminal: interactive TUI only
  "react-devtools-core", // 16.2MB React devtools bridge
  "asciify-image", // terminal image rendering (jimp chain below)
  "gifuct-js",
  "@jimp",
  "gifwrap",
  "jimp",
  "pixelmatch",
  "js-binary-schema-parser",
  "@lydell", // wasm image decoders for the jimp chain
  "@types", // 1.6MB type declarations: never required at runtime
];

// Precise sub-paths pruned INSIDE a package that is otherwise KEPT. Unlike
// PRUNE_PKGS these must NOT remove the whole package: node-notifier's JS entry
// has to stay because bundle/iflow.js does a top-level static `import` of it.
// Only its vendored toast binaries (~5.4MB) are dead on the ACP headless path —
// they are spawned solely by notify(), whose only caller is the interactive
// TUI's sendTaskCompletedNotification (removed). The extension's own OS
// notifications get their binaries from the ROOT node_modules copy via
// esbuild.mjs → vendor/os-notify/, an entirely different copy.
const PRUNE_NM_SUBPATHS = [path.join("node_modules", "node-notifier", "vendor")];

const argv = process.argv.slice(2);
function argValue(flag, fallback) {
  const i = argv.indexOf(flag);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
}
const hasFlag = (flag) => argv.includes(flag);

/**
 * Run npm with a proper argv array on every platform.
 *
 * The previous impl passed a single command string with
 * `shell: process.platform === "win32"`: on Windows the string goes to the
 * shell and works, but on POSIX `shell:false` makes Node treat the whole
 * string as a binary name → spawnSync ENOENT (hit on the ubuntu runner).
 *
 * Preferred path: drive npm's own npm-cli.js with the current Node binary —
 * no .cmd shims (Windows EINVAL, Node ≥20.12 / CVE-2024-27980), no shell
 * quoting, no DEP0190 (shell:true + args array). Falls back to the `npm`
 * binary on PATH: shell:true single string on Windows (.cmd shim needs a
 * shell), plain argv array on POSIX.
 */
function runNpm(args, opts = {}) {
  const npmCli = path.join(
    path.dirname(process.execPath),
    "node_modules",
    "npm",
    "bin",
    "npm-cli.js",
  );
  const base = { windowsHide: true, ...opts };
  if (existsSync(npmCli)) {
    return execFileSync(process.execPath, [npmCli, ...args], base);
  }
  if (process.platform === "win32") {
    return execFileSync(`npm ${args.join(" ")}`, base);
  }
  return execFileSync("npm", args, base);
}

// --from-dir: the version comes from the source dir's package.json (any
// --version value is ignored) and bundle/entry.js must exist.
let version = argValue("--version", null);
let fromTgz = argValue("--from", null);
let fromDir = argValue("--from-dir", null);
const force = hasFlag("--force");

if (fromTgz && fromDir) throw new Error("--from and --from-dir are mutually exclusive");

function adoptFromDir(dir) {
  dir = path.resolve(dir);
  if (!existsSync(path.join(dir, "package.json"))) {
    throw new Error(`--from-dir is not an iflow-cli package (no package.json): ${dir}`);
  }
  if (!existsSync(path.join(dir, "bundle", "entry.js"))) {
    throw new Error(`--from-dir has no bundle/entry.js: ${dir}`);
  }
  return dir;
}

if (fromDir) {
  fromDir = adoptFromDir(fromDir);
  version = JSON.parse(readFileSync(path.join(fromDir, "package.json"), "utf8")).version;
} else if (!version && !fromTgz) {
  // Default source: the committed in-repo fork snapshot, NOT the npm registry
  // and NOT a sibling checkout. This is what CI's plain actions/checkout@v4
  // provides; no env vars are required. The published CLI lags the local Mod
  // injections, so fail loudly if the snapshot is missing instead of silently
  // vendoring an incomplete package.
  const forkDir = process.env.IFLOW_VENDOR_FORK_DIR || IN_REPO_FORK_DIR;
  if (!existsSync(path.join(forkDir, "package.json"))) {
    throw new Error(
      `no CLI fork snapshot at ${forkDir} — packaging defaults to vendor/iflow-fork inside this repo. ` +
      `Restore the committed snapshot, or point IFLOW_VENDOR_FORK_DIR / --from-dir at an installed fork, ` +
      `or pass --version to opt back into the npm registry path.`,
    );
  }
  fromDir = adoptFromDir(forkDir);
  version = JSON.parse(readFileSync(path.join(fromDir, "package.json"), "utf8")).version;
  const origin = process.env.IFLOW_VENDOR_FORK_DIR ? "IFLOW_VENDOR_FORK_DIR" : "in-repo fork snapshot";
  console.log(`[vendor-cli] default source: ${origin} ${fromDir} (${version})`);
}

// (npm dist-tag resolution removed 2026-10-17; since 2026-11-15 the default
// source is the in-repo snapshot above, whose version is read off its
// package.json. The registry is consulted only with an explicit --version.)


// --sync-defaults: refresh the repo's default rule configs from this
// machine's ~/.iflow/ (run this after editing your local rules and before
// re-vendoring/publishing). All top-level *.json are synced except the
// denylist — settings.json and anything credential-bearing are never touched.
if (hasFlag("--sync-defaults")) {
  const home = process.env.IFLOW_HOME || path.join(process.env.USERPROFILE ?? process.env.HOME ?? "", ".iflow");
  mkdirSync(DEFAULTS_SRC, { recursive: true });
  let synced = 0;
  const skipped = [];
  for (const name of readdirSync(home)) {
    if (!name.endsWith(".json")) continue;
    if (isSyncDenied(name)) {
      skipped.push(name);
      continue;
    }
    const src = path.join(home, name);
    if (!statSync(src).isFile()) continue;
    cpSync(src, path.join(DEFAULTS_SRC, name), { force: true });
    synced++;
  }
  console.log(`[vendor-cli] synced ${synced} rule config(s) → scripts/iflow-defaults/`);
  if (skipped.length > 0) {
    console.log(`[vendor-cli] skipped (denylist): ${skipped.join(", ")}`);
  }
  process.exit(0);
}

function sizeOf(dir) {
  let total = 0;
  const walk = (p) => {
    for (const name of readdirSync(p)) {
      const full = path.join(p, name);
      // lstat, not stat: npm .bin holds symlinks on Linux; after pruning
      // packages the links become dangling and statSync (follows) throws
      // ENOENT. lstatSync measures the link itself — safe and correct.
      const st = lstatSync(full);
      if (st.isDirectory()) walk(full);
      else total += st.size;
    }
  };
  walk(dir);
  return total;
}

/**
 * Recursively remove every .bin directory under `root`. npm creates bin
 * shims (symlinks on Linux, .cmd files on Windows) at every nesting level
 * of node_modules; the CLI loads bundle/entry.js directly and never uses
 * them. Leaving symlinks in the tree causes vsce to crash during VSIX
 * packaging on Linux CI ("currentLevel is undefined").
 */
function removeBinDirs(root) {
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const full = path.join(dir, name);
      if (!statSync(full).isDirectory()) continue;
      if (name === ".bin") {
        rmSync(full, { recursive: true, force: true });
      } else {
        walk(full);
      }
    }
  };
  walk(root);
}

// Loader Mods whose *injection into bundle/iflow.js* is applied HERE, at
// vendoring time, instead of being baked into the committed snapshot. Each
// loader exports a `PATCHES` table of { id, anchor, replacement, sentinel }:
//   - `anchor`    must occur EXACTLY ONCE in the minified bundle;
//   - `sentinel`  a unique fragment of the injected code, absent before the
//                 patch and present exactly once afterwards (round-trip);
// Loader files themselves are ordinary bundle/*.cjs and ship with the copy.
// A missing loader, a non-unique anchor or a failed round-trip is a HARD
// error: silently shipping an unpatched (or double-patched) CLI is worse than
// failing the build.
const PATCH_LOADERS = [
  "oauth-strip-loader.cjs",
  "telemetry-strip-loader.cjs",
  "internal-host-strip-loader.cjs",
  "mcp-status-loader.cjs",
  "peer-message-loader.cjs",
];

function countOccurrences(haystack, needle) {
  if (!needle) return 0;
  let count = 0;
  let at = 0;
  while ((at = haystack.indexOf(needle, at)) !== -1) {
    count++;
    at += needle.length;
  }
  return count;
}

function applyLoaderPatches(pkgDir) {
  const bundlePath = path.join(pkgDir, "bundle", "iflow.js");
  if (!existsSync(bundlePath)) {
    throw new Error(`[vendor-cli] patch target missing: ${bundlePath}`);
  }
  const requireFromBundle = createRequire(bundlePath);
  let source = readFileSync(bundlePath, "utf8");
  let applied = 0;
  for (const loaderName of PATCH_LOADERS) {
    const loaderPath = path.join(pkgDir, "bundle", loaderName);
    if (!existsSync(loaderPath)) {
      throw new Error(`[vendor-cli] patch loader missing: bundle/${loaderName}`);
    }
    const mod = requireFromBundle(loaderPath);
    const patches = Array.isArray(mod.PATCHES) ? mod.PATCHES : null;
    if (!patches || patches.length === 0) {
      throw new Error(`[vendor-cli] patch loader exports no PATCHES: bundle/${loaderName}`);
    }
    for (const patch of patches) {
      const label = `${loaderName}:${patch.id}`;
      if (!patch.anchor || !patch.replacement || !patch.sentinel) {
        throw new Error(`[vendor-cli] malformed patch entry ${label}`);
      }
      const anchorHits = countOccurrences(source, patch.anchor);
      if (anchorHits !== 1) {
        throw new Error(`[vendor-cli] anchor not unique (${anchorHits} hits) for ${label}`);
      }
      if (countOccurrences(source, patch.sentinel) !== 0) {
        throw new Error(`[vendor-cli] bundle already patched (sentinel present) for ${label}`);
      }
      source = source.replace(patch.anchor, patch.replacement);
      const sentinelHits = countOccurrences(source, patch.sentinel);
      if (sentinelHits !== 1) {
        throw new Error(`[vendor-cli] round-trip failed (sentinel ${sentinelHits} hits) for ${label}`);
      }
      if (countOccurrences(source, patch.replacement) !== 1) {
        throw new Error(`[vendor-cli] round-trip failed (replacement not unique) for ${label}`);
      }
      applied++;
    }
  }
  writeFileSync(bundlePath, source);
  console.log(`[vendor-cli] applied ${applied} loader patch(es) to bundle/iflow.js`);
}

// Ship the loader rule configs alongside the CLI. The extension copies any
// MISSING ~/.iflow/*.json from here before connecting (existing user files
// are never overwritten). The source dir is populated by --sync-defaults,
// whose denylist already excludes credentials — but re-check here so a
// hand-placed credential file in scripts/iflow-defaults/ can never reach
// the VSIX. Runs on EVERY invocation — independent of the CLI vendoring
// idempotency check — so defaults stay fresh even when the CLI copy is up
// to date.
if (existsSync(DEFAULTS_SRC)) {
  mkdirSync(DEFAULTS_OUT, { recursive: true });
  let shipped = 0;
  for (const name of readdirSync(DEFAULTS_SRC)) {
    if (!name.endsWith(".json")) continue;
    if (isSyncDenied(name)) {
      throw new Error(
        `[vendor-cli] credential/user-state file in ${DEFAULTS_SRC}: ${name} — remove it before packaging`,
      );
    }
    cpSync(path.join(DEFAULTS_SRC, name), path.join(DEFAULTS_OUT, name), { force: true });
    shipped++;
  }
  console.log(`[vendor-cli] shipped ${shipped} default rule configs → vendor/iflow-defaults/`);
}

// Already vendored at the target version? Skip unless --force.
const pkgJsonPath = path.join(VENDOR_DIR, "package.json");
if (!force && existsSync(pkgJsonPath)) {
  try {
    const pkg = JSON.parse(readFileSync(pkgJsonPath, "utf8"));
    if (pkg.version === version) {
      const note = fromDir
        ? " (same version ≠ same content: Mod injections can change without a version bump — pass --force to re-vendor from the source dir)"
        : " (use --force to redo)";
      console.log(`[vendor-cli] vendor/iflow-cli already at ${version}, skipping${note}`);
      process.exit(0);
    }
  } catch {
    // corrupt marker → fall through and re-vendor
  }
}

const work = mkdtempSync(path.join(tmpdir(), "iflow-vendor-"));
try {
  let pkgDir;
  if (fromDir) {
    // Local source: carries its own node_modules (and any local loader
    // customizations the npm tarball does not ship) — copy as-is.
    console.log(`[vendor-cli] copying local CLI from ${fromDir} ...`);
    pkgDir = path.join(work, "package");
    cpSync(fromDir, pkgDir, { recursive: true });
    // A source checkout's .git must never ship: .vscodeignore excludes
    // .gitignore/.github but NOT .git/, so a 19MB repo would land in the
    // VSIX (the npm-tarball path never has one).
    rmSync(path.join(pkgDir, ".git"), { recursive: true, force: true });
  } else {
    // 1. Obtain the package tgz (npm pack, or a local --from tarball).
    let tgz;
    if (fromTgz) {
      tgz = path.resolve(fromTgz);
      if (!existsSync(tgz)) throw new Error(`--from tarball not found: ${tgz}`);
    } else {
      console.log(`[vendor-cli] npm pack ${NPM_PACKAGE}@${version} ...`);
      const out = runNpm(["pack", `${NPM_PACKAGE}@${version}`, "--pack-destination", work], {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "inherit"],
      });
      tgz = path.join(work, out.trim().split(/\r?\n/).filter(Boolean).at(-1));
    }

    // 2. Extract. tar is preinstalled on Windows 10+ (bsdtar) and Unix alike.
    console.log(`[vendor-cli] extracting ${path.basename(tgz)} ...`);
    execFileSync("tar", ["-xzf", tgz, "-C", work], { stdio: "inherit", windowsHide: true });
    pkgDir = path.join(work, "package");
    // --from tarball without --version: the real version lives in the
    // extracted package.json (logging + idempotency marker).
    version = version ?? JSON.parse(readFileSync(path.join(pkgDir, "package.json"), "utf8")).version;

    // 2b. The npm tarball does NOT ship node_modules — install the CLI's
    // runtime deps in place first. --ignore-scripts skips the package's own
    // postinstall hooks (they download editor plugins / ripgrep; pruned below,
    // never executed). Version resolution goes through the CLI's package.json
    // ranges, so the dependency tree follows whatever npm resolves today.
    console.log("[vendor-cli] npm install (production deps) ...");
    const installOut = runNpm(
      ["install", "--omit=dev", "--ignore-scripts", "--no-audit", "--no-fund"],
      {
        cwd: pkgDir,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "inherit"],
      },
    );
    console.log(
      "[vendor-cli] npm install:",
      installOut.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.startsWith("added")).join(" | ") || "(done)",
    );
  }

  if (!existsSync(path.join(pkgDir, "bundle", "entry.js"))) {
    throw new Error("unexpected layout: bundle/entry.js missing in source package");
  }

  // 3. Prune everything the ACP headless path never requires.
  for (const dir of PRUNE_DIRS) rmSync(path.join(pkgDir, dir), { recursive: true, force: true });
  rmSync(path.join(pkgDir, "README.md"), { force: true });
  rmSync(path.join(pkgDir, "package-lock.json"), { force: true }); // install-time resolution record
  const bundleDir = path.join(pkgDir, "bundle");
  if (existsSync(bundleDir)) {
    for (const file of PRUNE_GLOBS(bundleDir)) rmSync(file, { force: true });
  }
  const nmDir = path.join(pkgDir, "node_modules");
  if (existsSync(nmDir)) {
    for (const name of PRUNE_PKGS) rmSync(path.join(nmDir, name), { recursive: true, force: true });
    // Keep the package, drop only its unreachable vendored binaries.
    for (const sub of PRUNE_NM_SUBPATHS) rmSync(path.join(pkgDir, sub), { recursive: true, force: true });
  }

  // 3c. Apply the loader Mod injections (unique anchor + round-trip checked).
  applyLoaderPatches(pkgDir);

  // Remove all .bin dirs at every nesting level — npm creates symlinks
  // (Linux) or .cmd shims (Windows) that the CLI never uses and vsce can't
  // package symlinks ("currentLevel is undefined" on Linux CI).
  removeBinDirs(pkgDir);

  // 3b. Restore the exec bit on the CLI's prebuilt ripgrep binaries. The
  // npm tarball / vsce zip chain drops unix mode bits, and --ignore-scripts
  // skips the CLI's postinstall that would have chmod'd them — on installed
  // machines `rg` then lands 0644 and every CLI search tool fails with
  // "spawn .../vendors/ripgrep/x64-darwin/rg EACCES" (1.2.3, macOS). The
  // extension also chmods at connect time (cli-locator.ensureVendorBinariesExecutable)
  // as a belt-and-braces for already-shipped VSIXes.
  const rgRoot = path.join(pkgDir, "vendors", "ripgrep");
  if (existsSync(rgRoot)) {
    let chmodded = 0;
    for (const platform of readdirSync(rgRoot)) {
      if (platform.endsWith("win32")) continue; // ntfs has no exec bit
      const bin = path.join(rgRoot, platform, "rg");
      if (!existsSync(bin)) continue;
      chmodSync(bin, 0o755);
      chmodded++;
    }
    console.log(`[vendor-cli] chmod +x ${chmodded} ripgrep binary(ies)`);
  }

  // 4. Swap into vendor/ (cpSync, not rename: tmp may be on another drive).
  rmSync(VENDOR_DIR, { recursive: true, force: true });
  mkdirSync(path.dirname(VENDOR_DIR), { recursive: true });
  cpSync(pkgDir, VENDOR_DIR, { recursive: true });

  const mb = (sizeOf(VENDOR_DIR) / 1024 / 1024).toFixed(1);
  console.log(`[vendor-cli] vendored ${NPM_PACKAGE}@${version} → vendor/iflow-cli (${mb} MB)`);
} finally {
  rmDir(work, { recursive: true, force: true });
}
