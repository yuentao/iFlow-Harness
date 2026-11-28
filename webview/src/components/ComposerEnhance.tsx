import { useEffect, useRef, useState, type Dispatch, type RefObject, type SetStateAction } from "react";
import type { WebviewToHost } from "../../../shared/messages";
import { t } from "../i18n";

export interface ComposerEnhanceParams {
  text: string;
  /** Current draft in a ref — the reply listener registers once and must
   * read the live draft, never the `text` captured at mount. */
  textRef: RefObject<string>;
  setText: Dispatch<SetStateAction<string>>;
  taRef: RefObject<HTMLTextAreaElement | null>;
  controlsLocked: boolean;
  send: (msg: WebviewToHost) => void;
  notify: (message: string, level?: "info" | "warning" | "error") => void;
}

export interface ComposerEnhanceState {
  enhancing: boolean;
  /** Non-null while an enhanced rewrite is shown (wand toggles back to the original). */
  enhanceOriginal: RefObject<string | null>;
  enhance: () => void;
  cancelInflight: () => void;
}

/**
 * Enhance Prompt: hand the draft to the host (one internal prompt, never
 * recorded in the transcript) and fill the rewrite back in. The original text
 * is kept in a ref so a second click undoes the enhancement.
 *
 * Anti-footgun (the rewrite takes 40-180s): re-clicking the wand cancels the
 * in-flight request; submitting or switching sessions cancels it too; and a
 * reply whose draft the user edited meanwhile is DISCARDED instead of
 * clobbering fresh typing. `enhanceSnapshot` records the exact draft the
 * rewrite was generated from — the host additionally drops replies that
 * arrive after a cancel or a session switch.
 */
export function useComposerEnhance({
  text,
  textRef,
  setText,
  taRef,
  controlsLocked,
  send,
  notify,
}: ComposerEnhanceParams): ComposerEnhanceState {
  const [enhancing, setEnhancing] = useState(false);
  const enhanceSeq = useRef(0);
  const enhancePending = useRef(false);
  const enhanceOriginal = useRef<string | null>(null);
  const enhanceSnapshot = useRef<string | null>(null);
  function showNote(message: string, level: "info" | "warning" | "error" = "warning"): void {
    notify(message, level);
  }

  function cancelInflight(): void {
    if (enhancePending.current) {
      send({ type: "cancelEnhance", requestId: enhanceSeq.current });
      // Late replies can no longer match the sequence → ignored here too, even
      // against a host build that still answers a cancelled request.
      enhanceSeq.current += 1;
      enhancePending.current = false;
      setEnhancing(false);
    }
    // The "enhanced" marker describes ONE draft. Once that draft is gone (the
    // prompt was sent, or the session switched) the marker must go with it —
    // otherwise the wand keeps its enhanced tint and a click would restore a
    // stale prompt into the now-empty composer.
    enhanceOriginal.current = null;
    enhanceSnapshot.current = null;
  }

  function enhance(): void {
    // While a rewrite is in flight the wand becomes a cancel button.
    if (enhancePending.current) {
      cancelInflight();
      showNote(t("已取消增强"), "info");
      return;
    }
    const value = text.trim();
    if (!value || controlsLocked) return;
    // Second click while an enhancement is shown: restore the original draft.
    if (enhanceOriginal.current !== null) {
      setText(enhanceOriginal.current);
      enhanceOriginal.current = null;
      showNote(t("已还原原始输入"), "info");
      return;
    }
    enhancePending.current = true;
    setEnhancing(true);
    enhanceOriginal.current = text;
    enhanceSnapshot.current = text;
    send({ type: "enhancePrompt", requestId: ++enhanceSeq.current, text: value });
  }

  useEffect(() => {
    const handler = (event: MessageEvent) => {
      const msg = event.data;
      if (msg?.type !== "enhancedPrompt" || msg.requestId !== enhanceSeq.current) return;
      enhancePending.current = false;
      setEnhancing(false);
      const snapshot = enhanceSnapshot.current;
      enhanceSnapshot.current = null;
      if (msg.error) {
        // Keep the original draft (the host preserved it too).
        enhanceOriginal.current = null;
        showNote(msg.error);
        return;
      }
      // The user kept typing while the rewrite was in flight — never
      // clobber fresh work; drop the result instead.
      if (snapshot !== null && textRef.current !== snapshot) {
        enhanceOriginal.current = null;
        showNote(t("输入已修改，已放弃增强结果"));
        return;
      }
      setText(msg.text);
      showNote(t("已增强输入（再次点击增强可还原）"), "info");
      requestAnimationFrame(() => taRef.current?.focus());
    };
    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 增强结果监听只挂载一次；回调仅读 ref 与稳定 setter，重复订阅无意义
  }, []);

  return { enhancing, enhanceOriginal, enhance, cancelInflight };
}