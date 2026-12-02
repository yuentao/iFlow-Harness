# webview/src/components/ComposerEnhance.tsx

## Responsibility
`useComposerEnhance` hook implementing the Enhance Prompt wand: hands the draft to the host, fills the rewrite back in, and supports undo/cancel.

## Coupled files
`shared/messages.ts`, `webview/src/i18n.ts`, `webview/src/use-host-message.ts`, `webview/src/components/Composer.tsx`.

## Contract
Exports `ComposerEnhanceParams`, `ComposerEnhanceState`, `useComposerEnhance`. Sends `enhancePrompt` and `cancelEnhance` host messages keyed by `enhanceSeq`.

## Invariants
Re-clicking the wand cancels in-flight work. Replies whose draft changed since `enhanceSnapshot` are discarded. Submitting or switching sessions cancels the request.
