import { createContext, useContext } from "react";
import type { SectionHeaderSetter } from "./settings-types";

/**
 * Shell → section channel for the contextual header setter. The default
 * no-op keeps sections renderable in isolation (unit tests / previews) where
 * no settings shell is mounted.
 */
export const SettingsHeaderContext = createContext<SectionHeaderSetter>(() => {});

/**
 * Resolve the header setter from an explicit prop (standalone / test callers)
 * or from the surrounding settings shell. Keeping the override optional means
 * the shell no longer has to drill `onHeader` through every tab wrapper, while
 * direct renders of a section keep behaving exactly as before.
 */
export function useSettingsHeader(override?: SectionHeaderSetter): SectionHeaderSetter {
  const fromContext = useContext(SettingsHeaderContext);
  return override ?? fromContext;
}
