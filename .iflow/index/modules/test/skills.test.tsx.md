## Responsibility
Tests skill invocation syntax, `buildSkillPrompt` payload, session skill state, and `Composer` slash-command skill popup in jsdom.

## Coupled files
`shared/skills.ts`, `shared/session-state.ts`, `shared/messages.ts`, `src/skills/service.ts`, `webview/src/components/Composer.tsx`, `webview/src/components/ui`.

## Contract
`parseSkillInvocation` handles `/skill <name>` with optional args and rejects `/skill`, `/skills`, `/compress`. Prompt carries base directory, note that project paths resolve against cwd, skill body verbatim, and instruction. Composer lists `/skill pdf` entry.

## Invariants
Skill body transported verbatim, never rewritten by host. Base directory locates skill-bundled files only. jsdom needs `scrollIntoView` shim.