/**
 * Editor-state header override a section reports to the settings shell: the
 * shell swaps its title and shows a back arrow while a sub-editor is open.
 *
 * Lives in its own module so the shell and its child sections can share the
 * contract without any child importing the parent (which was a reverse type
 * import: SettingsModal → Card → SettingsModal).
 */
export interface SectionHeader {
  back: () => void;
  title: string;
}

/** Callback a section uses to publish (`{ back, title }`) or clear (`null`) its header override. */
export type SectionHeaderSetter = (header: SectionHeader | null) => void;
