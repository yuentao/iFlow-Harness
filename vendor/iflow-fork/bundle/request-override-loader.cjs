/**
 * request-override-loader.cjs
 *
 * Merged loader for the two request-parameter monkey-patches that used to be
 * baked into bundle/iflow.js as separate files:
 *
 *   1. output-token-limit-loader.cjs — raises/overrides iFlow's hardcoded
 *      output token cap by hijacking max_new_tokens / max_tokens on the
 *      request body.
 *   2. kimi-request-override-loader.cjs — normalizes Kimi request parameters
 *      (fixed sampling values, legacy thinking field removal, reasoning_effort).
 *
 * The original bake order in iflow.js was:
 *   require("./output-token-limit-loader.cjs").load(A2),
 *   require("./kimi-request-override-loader.cjs").load(A2)
 * So output-token-limit wrapped configureThinkingRequest /
 * configureNonThinkingRequest FIRST and Kimi wrapped them SECOND. `load()`
 * below reproduces that exact wrapping order: the first wrapper installed is
 * the innermost at call time, so the effective per-request sequence stays
 *   base adapter -> output-token-limit -> Kimi overrides.
 *
 * Config files are unchanged and still read from ~/.iflow/:
 *   output-token-limits.json  and  kimi-request-overrides.json
 *
 * Every function body is carried over verbatim from the two original loaders.
 * The only additions are the two isolated IIFE scopes (to avoid the many
 * colliding local names such as loadConfig / DEFAULT_CONFIG), the merged
 * `load`, a per-adapter idempotency guard, and the PATCHES anchor table used by
 * test/vendor-request-override-loader.test.ts as a regression lock on the
 * baked single-require injection.
 */

"use strict";

const path = require('path');
const fs = require('fs');
const os = require('os');

/** Per-adapter guard: repeated require()/load() must never double-wrap. */
const LOADED_MARKER = Symbol.for('iflow.request-override-loader.loaded');

/** The single baked require call in bundle/iflow.js. */
const LOADER_REF = 'require("./request-override-loader.cjs")';

// ---------------------------------------------------------------------------
// 1. Output token limit — verbatim from output-token-limit-loader.cjs
// ---------------------------------------------------------------------------
const outputTokenLimit = (function () {
  const LOG_PREFIX = '[OutputTokenLimit]';
  const CONFIG_PATH = path.join(os.homedir(), '.iflow', 'output-token-limits.json');

  /**
   * Request body fields whose assignment must be intercepted.
   * iFlow writes the MOt() result into max_new_tokens for every model, and into
   * max_tokens for kimi-k2.5 / deepseek / aone-mode requests.
   */
  const TARGET_FIELDS = ['max_new_tokens', 'max_tokens'];

  /**
   * Default configuration — used when user config file is missing or invalid.
   * defaultLimit 32768 raises the builtin 8000/8192 fallbacks to a level most
   * modern models support, while "floor" mode keeps higher builtin values
   * (e.g. gemini 65536) untouched.
   */
  const DEFAULT_CONFIG = {
    version: '1.0.0',
    mode: 'floor',
    defaultLimit: 32768,
    modelLimits: []
  };

  /**
   * Coerce a raw value into a positive integer limit, or 0 when invalid.
   */
  function sanitizeLimit(value) {
    const n = typeof value === 'string' ? Number.parseInt(value, 10) : value;
    if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0) return 0;
    return Math.floor(n);
  }

  /**
   * Load user configuration from ~/.iflow/output-token-limits.json.
   * Falls back to DEFAULT_CONFIG on missing/invalid file.
   */
  function loadConfig() {
    try {
      if (!fs.existsSync(CONFIG_PATH)) return { ...DEFAULT_CONFIG };
      const raw = fs.readFileSync(CONFIG_PATH, 'utf8');
      const userConfig = JSON.parse(raw);
      if (!userConfig || typeof userConfig !== 'object') return { ...DEFAULT_CONFIG };
      return normalizeConfig(userConfig);
    } catch (e) {
      console.warn(`${LOG_PREFIX} Config load failed, using defaults: ${e.message}`);
      return { ...DEFAULT_CONFIG };
    }
  }

  /**
   * Merge user config over defaults and validate every field.
   */
  function normalizeConfig(userConfig) {
    const merged = { ...DEFAULT_CONFIG, ...userConfig };
    if (merged.mode !== 'override' && merged.mode !== 'floor') {
      if (userConfig && userConfig.mode !== undefined) {
        console.warn(`${LOG_PREFIX} Unknown mode "${userConfig.mode}", falling back to "floor"`);
      }
      merged.mode = 'floor';
    }
    merged.defaultLimit = sanitizeLimit(merged.defaultLimit);
    if (!Array.isArray(merged.modelLimits)) merged.modelLimits = [];
    merged.modelLimits = merged.modelLimits.filter((rule) => {
      if (!rule || typeof rule.pattern !== 'string' || rule.pattern.length === 0) return false;
      const limit = sanitizeLimit(rule.limit);
      if (limit <= 0) return false;
      rule.limit = limit;
      return true;
    });
    return merged;
  }

  /**
   * Resolve the configured output token limit for a model.
   * @param {string} modelName
   * @param {object} config
   * @returns {number} positive limit, or 0 when the request should be left untouched
   */
  function resolveLimit(modelName, config) {
    if (modelName && typeof modelName === 'string') {
      const name = modelName.toLowerCase();
      for (const rule of config.modelLimits) {
        try {
          if (new RegExp(rule.pattern, 'i').test(name)) return rule.limit;
        } catch (e) {
          console.warn(`${LOG_PREFIX} Invalid regex pattern "${rule.pattern}": ${e.message}`);
          if (name.includes(rule.pattern.toLowerCase())) return rule.limit;
        }
      }
    }
    return config.defaultLimit;
  }

  /**
   * Intercept writes to a request body field so the final serialized value is
   * governed by the configured limit instead of iFlow's builtin MOt() result.
   */
  function hijackField(requestBody, field, limit, mode) {
    let current = requestBody[field];
    Object.defineProperty(requestBody, field, {
      configurable: true,
      enumerable: true,
      get() {
        if (mode === 'override') return limit;
        return typeof current === 'number' && current > limit ? current : limit;
      },
      set(value) {
        current = value;
      }
    });
  }

  /**
   * Apply the configured limit to a request body, when one resolves.
   */
  function applyOutputTokenLimit(config, modelName, requestBody) {
    const limit = resolveLimit(modelName, config);
    if (limit <= 0) return;
    if (!requestBody || typeof requestBody !== 'object') return;
    for (const field of TARGET_FIELDS) {
      try {
        hijackField(requestBody, field, limit, config.mode);
      } catch (e) {
        console.warn(`${LOG_PREFIX} Failed to hijack "${field}": ${e.message}`);
      }
    }
  }

  /** Formerly the module's `load`; now applied as step 1 of the merged load. */
  function applyPatch(adapter) {
    const config = loadConfig();

    if (!adapter || typeof adapter !== 'object') {
      console.warn(`${LOG_PREFIX} Invalid adapter, skipping setup`);
      return;
    }

    adapter._outputTokenLimitConfig = config;

    adapter.resolveOutputTokenLimit = function (modelName) {
      return resolveLimit(modelName, this._outputTokenLimitConfig);
    };

    // Monkey-patch A2.configureThinkingRequest
    const originalConfigureThinkingRequest = adapter.configureThinkingRequest;
    if (typeof originalConfigureThinkingRequest === 'function') {
      adapter.configureThinkingRequest = function (modelName, requestBody, thinkingConfig) {
        const result = originalConfigureThinkingRequest.call(this, modelName, requestBody, thinkingConfig);
        applyOutputTokenLimit(this._outputTokenLimitConfig, modelName, requestBody);
        return result;
      };
    }

    // Monkey-patch A2.configureNonThinkingRequest
    const originalConfigureNonThinkingRequest = adapter.configureNonThinkingRequest;
    if (typeof originalConfigureNonThinkingRequest === 'function') {
      adapter.configureNonThinkingRequest = function (modelName, requestBody) {
        const result = originalConfigureNonThinkingRequest.call(this, modelName, requestBody);
        applyOutputTokenLimit(this._outputTokenLimitConfig, modelName, requestBody);
        return result;
      };
    }

    adapter.getOutputTokenLimitConfig = function () {
      return this._outputTokenLimitConfig;
    };

    adapter.updateOutputTokenLimitConfig = function (newConfig) {
      this._outputTokenLimitConfig = normalizeConfig({ ...this._outputTokenLimitConfig, ...newConfig });
      try {
        fs.writeFileSync(CONFIG_PATH, JSON.stringify(this._outputTokenLimitConfig, null, 2), 'utf-8');
      } catch (e) {
        console.warn(`${LOG_PREFIX} Config save failed: ${e.message}`);
      }
      return true;
    };

    adapter.reloadOutputTokenLimitConfig = function () {
      this._outputTokenLimitConfig = loadConfig();
      return this._outputTokenLimitConfig;
    };

    console.log(`${LOG_PREFIX} mode: ${config.mode}, defaultLimit: ${config.defaultLimit}, modelLimits: ${config.modelLimits.length} rules`);
    console.log(`${LOG_PREFIX} Patched configureThinkingRequest and configureNonThinkingRequest`);

    return adapter;
  }

  return { applyPatch, loadConfig, normalizeConfig, resolveLimit, applyOutputTokenLimit, DEFAULT_CONFIG };
})();

// ---------------------------------------------------------------------------
// 2. Kimi request override — verbatim from kimi-request-override-loader.cjs
// ---------------------------------------------------------------------------
const kimiRequestOverride = (function () {
  const LOG_PREFIX = '[KimiRequestOverride]';
  const CONFIG_PATH = path.join(os.homedir(), '.iflow', 'kimi-request-overrides.json');

  const DEFAULT_CONFIG = {
    requestOverrides: [
      {
        pattern: '^kimi-k3(?:$|[-.:])',
        set: {
          temperature: 1,
          top_p: 0.95,
          presence_penalty: 0,
          frequency_penalty: 0
        },
        delete: [
          'thinking'
        ],
        setIfMissing: {
          reasoning_effort: 'max'
        }
      }
    ]
  };

  function normalizeLegacyConfig(config) {
    const normalized = { ...config };

    if (!Array.isArray(normalized.requestOverrides) || normalized.requestOverrides.length === 0) {
      const legacyRules = Array.isArray(normalized.forceTemperatureModels)
        ? normalized.forceTemperatureModels
        : [];

      normalized.requestOverrides = legacyRules
        .filter(rule => rule && typeof rule === 'object' && typeof rule.pattern === 'string')
        .map(rule => ({
          pattern: rule.pattern,
          set: typeof rule.temperature === 'number'
            ? { temperature: rule.temperature }
            : {}
        }));
    }

    if (!Array.isArray(normalized.requestOverrides) || normalized.requestOverrides.length === 0) {
      normalized.requestOverrides = DEFAULT_CONFIG.requestOverrides;
    }

    return normalized;
  }

  function loadConfig() {
    try {
      if (!fs.existsSync(CONFIG_PATH)) return DEFAULT_CONFIG;
      const raw = fs.readFileSync(CONFIG_PATH, 'utf8');
      const userConfig = JSON.parse(raw);
      if (!userConfig || typeof userConfig !== 'object') return DEFAULT_CONFIG;
      return normalizeLegacyConfig({ ...DEFAULT_CONFIG, ...userConfig });
    } catch (e) {
      console.warn(`${LOG_PREFIX} Config load failed, using defaults: ${e.message}`);
      return DEFAULT_CONFIG;
    }
  }

  function matchesPattern(modelName, pattern) {
    if (!modelName || typeof modelName !== 'string' || typeof pattern !== 'string') {
      return false;
    }

    try {
      return new RegExp(pattern, 'i').test(modelName);
    } catch (e) {
      console.warn(`${LOG_PREFIX} Invalid regex pattern "${pattern}": ${e.message}`);
      return modelName.toLowerCase().includes(pattern.toLowerCase());
    }
  }

  function getMatchedOverrides(modelName, config) {
    if (!modelName || typeof modelName !== 'string') return [];
    const rules = Array.isArray(config?.requestOverrides)
      ? config.requestOverrides
      : [];

    return rules.filter(rule => rule && typeof rule === 'object' && matchesPattern(modelName, rule.pattern));
  }

  function applyOverrideRule(requestBody, rule) {
    if (!requestBody || typeof requestBody !== 'object' || !rule || typeof rule !== 'object') {
      return;
    }

    if (rule.set && typeof rule.set === 'object') {
      for (const [key, value] of Object.entries(rule.set)) {
        requestBody[key] = value;
      }
    }

    if (Array.isArray(rule.delete)) {
      for (const key of rule.delete) {
        if (typeof key === 'string' && key in requestBody) {
          delete requestBody[key];
        }
      }
    }

    if (rule.setIfMissing && typeof rule.setIfMissing === 'object') {
      for (const [key, value] of Object.entries(rule.setIfMissing)) {
        if (requestBody[key] === undefined) {
          requestBody[key] = value;
        }
      }
    }
  }

  function applyRequestOverrides(modelName, requestBody, config) {
    if (!requestBody || typeof requestBody !== 'object') return;
    const matchedRules = getMatchedOverrides(modelName, config);
    for (const rule of matchedRules) {
      applyOverrideRule(requestBody, rule);
    }
  }

  /** Formerly the module's `load`; now applied as step 2 of the merged load. */
  function applyPatch(adapter) {
    const config = loadConfig();

    if (!adapter || typeof adapter !== 'object') {
      console.warn(`${LOG_PREFIX} Invalid adapter, skipping setup`);
      return;
    }

    adapter._kimiRequestOverrideConfig = config;

    const originalConfigureThinkingRequest = adapter.configureThinkingRequest;
    if (typeof originalConfigureThinkingRequest === 'function') {
      adapter.configureThinkingRequest = function(modelName, requestBody, thinkingConfig) {
        const result = originalConfigureThinkingRequest.call(this, modelName, requestBody, thinkingConfig);
        applyRequestOverrides(modelName, requestBody, this._kimiRequestOverrideConfig);
        return result;
      };
    }

    const originalConfigureNonThinkingRequest = adapter.configureNonThinkingRequest;
    if (typeof originalConfigureNonThinkingRequest === 'function') {
      adapter.configureNonThinkingRequest = function(modelName, requestBody) {
        const result = originalConfigureNonThinkingRequest.call(this, modelName, requestBody);
        applyRequestOverrides(modelName, requestBody, this._kimiRequestOverrideConfig);
        return result;
      };
    }

    adapter.getKimiRequestOverrideConfig = function() {
      return this._kimiRequestOverrideConfig;
    };

    adapter.updateKimiRequestOverrideConfig = function(newConfig) {
      this._kimiRequestOverrideConfig = normalizeLegacyConfig({ ...this._kimiRequestOverrideConfig, ...newConfig });
      try {
        fs.writeFileSync(CONFIG_PATH, JSON.stringify(this._kimiRequestOverrideConfig, null, 2), 'utf-8');
      } catch (e) {
        console.warn(`${LOG_PREFIX} Config save failed: ${e.message}`);
      }
      return true;
    };

    console.log(`${LOG_PREFIX} requestOverrides: ${config.requestOverrides.length} rules`);
    console.log(`${LOG_PREFIX} Patched configureThinkingRequest and configureNonThinkingRequest`);

    return adapter;
  }

  return {
    applyPatch,
    loadConfig,
    normalizeLegacyConfig,
    matchesPattern,
    getMatchedOverrides,
    applyOverrideRule,
    applyRequestOverrides,
    DEFAULT_CONFIG
  };
})();

/**
 * Anchors for the single require injection baked into bundle/iflow.js.
 * `anchor` is the unique insertion site; `sentinel` is the injected merged
 * loader call (absent before injection, present exactly once afterwards);
 * `replacement` is anchor + injected call. Kept as a regression lock so a
 * future fork re-sync cannot drop or duplicate the merged require.
 */
const PATCHES = Object.freeze([
  {
    id: 'request-override-load',
    anchor: 'A2=new Dqe,require("./multimodal-model-loader.cjs").load(_4)',
    sentinel: LOADER_REF + '.load(A2)',
    replacement: 'A2=new Dqe,require("./multimodal-model-loader.cjs").load(_4),' + LOADER_REF + '.load(A2)'
  }
]);

/**
 * Apply both request-parameter patches in the ORIGINAL bake order:
 * output-token-limit first (innermost wrapper), then Kimi (outermost wrapper).
 * The per-adapter marker makes repeated require()/load() a no-op.
 */
function load(adapter) {
  if (adapter && typeof adapter === 'object') {
    if (adapter[LOADED_MARKER]) return adapter;
    Object.defineProperty(adapter, LOADED_MARKER, { value: true, configurable: true });
  }

  outputTokenLimit.applyPatch(adapter);
  kimiRequestOverride.applyPatch(adapter);

  return adapter;
}

module.exports = {
  load,
  PATCHES,
  LOADER_REF,
  outputTokenLimit,
  kimiRequestOverride,
  // Flat aliases for the helpers each original loader used to export.
  loadOutputTokenLimitConfig: outputTokenLimit.loadConfig,
  resolveOutputTokenLimit: outputTokenLimit.resolveLimit,
  OUTPUT_TOKEN_LIMIT_DEFAULT_CONFIG: outputTokenLimit.DEFAULT_CONFIG,
  loadKimiRequestOverrideConfig: kimiRequestOverride.loadConfig,
  KIMI_REQUEST_OVERRIDE_DEFAULT_CONFIG: kimiRequestOverride.DEFAULT_CONFIG
};
