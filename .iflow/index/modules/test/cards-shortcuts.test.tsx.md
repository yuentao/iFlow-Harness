## Responsibility
Tests keyboard shortcuts and focus behavior for approval, question, and pending cards.
## Coupled files
`webview/src/components/PendingCards`; `shared/messages`; `test/cards-shortcuts.test.tsx`.
## Contract
Uses React DOM, jsdom, vitest store/i18n mocks; dispatches keydown events and inspects rendered buttons.
## Invariants
Escape respects handled events and IME input. Cards cap body height and expose action rows. Autofocus targets exist.