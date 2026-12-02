## Responsibility
Tool-execution approval card. Renders pending permission request options and answer controls.

## Coupled files
Dependencies: `./ui`, `./DiffView`, `../store`, `../i18n`, `../../../shared/messages`, `lucide-react`.

## Contract
Exports `ApprovalCard`. Sorts permission options by `KIND_ORDER` and maps kinds to button variants.

## Invariants
Safe reject option is highlighted. Keyboard shortcuts answer options; card hides after answer.