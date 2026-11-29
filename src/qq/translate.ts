/**
 * QQ 纯逻辑层可注入的翻译端口（零 vscode 依赖）。
 *
 * `translate(message, ...args)` 的中文原文即 l10n key，参数用 `{0}` / `{1}`
 * 占位 —— 与 `vscode.l10n.t` 和 webview `t()` 完全同口径。
 *
 * 默认实现「恒等」：不翻译成其它语言，但仍按 `{0}` / `{1}` 替换参数，
 * 使中文原文在缺省（中文宿主 / 单测）环境下逐字保持原样。宿主接线时注入
 * `vscode.l10n.t` 包装，本地可见文案即可随宿主语言本地化。
 *
 * 远端 QQ 用户回执刻意不经此端口（远端用户不共享本机 locale）。
 */
export type QqTranslate = (message: string, ...args: unknown[]) => string;

/** 默认翻译：保留中文原文，仅做 `{n}` 参数替换。 */
export const identityTranslate: QqTranslate = (message, ...args) => {
  let out = message;
  for (let i = 0; i < args.length; i += 1) {
    out = out.replaceAll(`{${i}}`, String(args[i]));
  }
  return out;
};
