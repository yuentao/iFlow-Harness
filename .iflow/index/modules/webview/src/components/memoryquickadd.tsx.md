## Responsibility

Quick-add dialog for saving an assistant message as a memory fact.

## Coupled files

Imports `../../../shared/messages`, `../store`, `../use-host-message`, `../i18n`, `./ui`, and `lucide-react`.

## Contract

Exports `MemoryQuickAdd`; takes `request` text/seq and `onClose`; sends host `appendMemoryFact`.

## Invariants

Matches `memorySaved` by `requestId`; 15s timeout; failure keeps dialog open; text capped at 2,000.