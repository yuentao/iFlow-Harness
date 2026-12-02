## Responsibility
Main webview application shell. Connects chat store state to top-level UI and session controls.

## Coupled files
Not confirmed from bounded outline.

## Contract
Exports `App`. Reads `useChat` selectors for state, settings, and pending actions.

## Invariants
Theme follows host setting and editor theme. Header scroll and session lists are store-driven.