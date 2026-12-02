## Responsibility
Checks that exactly one indicator describes a running turn by moving the countdown into the streaming pill.

## Coupled files
`../webview/src/components/MessageList`, `../shared/messages`, `../webview/src/store`, `../webview/src/i18n`.

## Contract
Hoisted store stub backs `useChat` selector and `getState`; `t` mock substitutes `{0}`-style placeholders; renders `MessageList` under jsdom.

## Invariants
`pickStreamingNotice` governs the choice; the countdown message renders once and the bottom toast stack skips it.
