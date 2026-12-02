## Responsibility

Settings memory section for files, facts, editing, knowledge docs, and curation feedback.

## Coupled files

Bounded outline omits import paths; uses `useChat`, `useSettingsHeader`, and shared memory UI and message types.

## Contract

Exports `MemorySection`; manages memory file edit/save, fact append, knowledge generation/toggle, and curation.

## Invariants

Tracks write and edit requests by refs; preserves conflict and save errors; scopes files by global/project and role.