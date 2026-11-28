import { useEffect, useRef, useState, type Dispatch, type RefObject, type SetStateAction } from "react";

export interface ComposerHistoryParams {
  taRef: RefObject<HTMLTextAreaElement | null>;
  text: string;
  mentionQuery: string | null;
  setText: Dispatch<SetStateAction<string>>;
  closeMention: () => void;
  getUserHistory: () => string[];
  activeSessionId: string | null;
  /** Cancel any in-flight enhance request when the session changes. */
  onSessionChange: () => void;
}

export interface ComposerHistoryState {
  histIndex: number;
  setHistIndex: Dispatch<SetStateAction<number>>;
  histDraft: RefObject<string | null>;
  histEntryRef: RefObject<string | null>;
  editedRecall: RefObject<boolean>;
  recallHistory: (dir: -1 | 1) => boolean;
}

/**
 * Shell-style ↑/↓ prompt-history recall for the composer textarea.
 *
 * History is read imperatively at keypress time (`getUserHistory` closes over
 * `useChat.getState()`) instead of subscribing to `blocks`: a blocks selector
 * would re-render the whole composer on every blockPatch and undo the P2-1
 * selector split. `histIndex`: -1 = not browsing; 0 = newest; k = (k+1)-th
 * newest. `histDraft` holds the pre-browsing buffer, restored when ↓ walks
 * past the newest entry back out of history.
 *
 * Recall writes the textarea directly (no onChange), so the caller closes the
 * @-mention popup first; the `closeMention` callback keeps that independent of
 * the store here.
 */
export function useComposerHistory({
  taRef,
  text,
  mentionQuery,
  setText,
  closeMention,
  getUserHistory,
  activeSessionId,
  onSessionChange,
}: ComposerHistoryParams): ComposerHistoryState {
  const [histIndex, setHistIndex] = useState(-1);
  const histDraft = useRef<string | null>(null);
  const histEntryRef = useRef<string | null>(null);
  const editedRecall = useRef(false);

  // A history buffer belongs to one session. Reset it before a restored/new
  // session can reuse the composer instance, otherwise ArrowDown may restore
  // the previous session's draft into the new session.
  useEffect(() => {
    setHistIndex(-1);
    histDraft.current = null;
    histEntryRef.current = null;
    editedRecall.current = false;
    // Session changed: the host drops the rewrite on its session-isolation
    // check WITHOUT replying, so the wand must be reset locally here or it
    // would spin forever. onSessionChange tells the host to abort.
    onSessionChange();
    // onSessionChange reads a stable ref in the caller; only a session change
    // resets the buffer (same single effect as before the extraction).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSessionId]);

  function setCaretToEnd(): void {
    requestAnimationFrame(() => {
      const ta = taRef.current;
      if (!ta) return;
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
    });
  }

  function applyRecall(value: string): void {
    histEntryRef.current = value;
    setText(value);
    closeMention();
    setCaretToEnd();
  }

  /** dir=-1 recalls an older prompt, dir=+1 a newer one (or the draft).
   * Returns true when the keystroke was consumed. */
  function recallHistory(dir: -1 | 1): boolean {
    // The @-mention popup being OPEN (even with zero hits) means the user is
    // mid-token — recall would replace the whole draft including the "@…"
    // fragment. The popup's own ArrowUp/Down branches only fire when hits
    // exist, so the guard belongs here rather than in the popup branch.
    if (mentionQuery !== null) return false;
    if (editedRecall.current) {
      editedRecall.current = false;
      return false;
    }
    const ta = taRef.current;
    if (!ta || ta.selectionStart === null || ta.selectionEnd === null) return false;
    if (ta.selectionStart !== ta.selectionEnd) return false;
    if (histIndex >= 0 && text !== histEntryRef.current) {
      setHistIndex(-1);
      histDraft.current = null;
      histEntryRef.current = null;
      return false;
    }
    if (dir === -1) {
      // ↑ only recalls while the caret sits on the FIRST line — multi-line
      // navigation inside the draft keeps its normal meaning.
      const before = ta.value.slice(0, ta.selectionStart);
      if (before.includes("\n")) return false;
      const hist = getUserHistory();
      if (hist.length === 0) return false;
      if (histIndex < 0) {
        histDraft.current = text;
        setHistIndex(0);
        applyRecall(hist[0] ?? "");
        return true;
      }
      if (histIndex >= hist.length - 1) return true; // already at the oldest — swallow
      const next = histIndex + 1;
      setHistIndex(next);
      applyRecall(hist[next] ?? "");
      return true;
    }
    // ↓: only while browsing history AND the caret is on the LAST line.
    if (histIndex < 0) return false;
    const after = ta.value.slice(ta.selectionEnd);
    if (after.includes("\n")) return false;
    const hist = getUserHistory();
    if (histIndex === 0) {
      setHistIndex(-1);
      applyRecall(histDraft.current ?? "");
      histDraft.current = null;
      histEntryRef.current = null;
      return true;
    }
    const next = histIndex - 1;
    setHistIndex(next);
    applyRecall(hist[next] ?? "");
    return true;
  }

      return { histIndex, setHistIndex, histDraft, histEntryRef, editedRecall, recallHistory };

    }

    

  