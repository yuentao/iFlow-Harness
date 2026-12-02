## Responsibility
Verifies `InitIndexCard` lifecycle: completed and failed states persist, and new sessions or init runs reset normally.

## Coupled files
Imports `webview/src/components/InitIndexCard` and `test/helpers/store-mock`.

## Contract
Renders `InitIndexCard`, dispatches `initIndexProgress` messages, and asserts persistent completed and failed card states.

## Invariants
Completed and failed cards stay visible; new session state clears them; a new init run appears normally.