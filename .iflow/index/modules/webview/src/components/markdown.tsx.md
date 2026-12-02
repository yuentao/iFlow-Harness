## Responsibility

Renders sanitized Markdown with code-copy controls, streaming caret, mermaid blocks, and parse caching.

## Coupled files

Imports `marked`, `dompurify`, `mermaid`, `../store`, `../highlight`, and `../i18n`.

## Contract

Exports `copyText`, `MarkdownProps`, and memoized `Markdown`; props are `text` and optional `streamCaret`.

## Invariants

Sanitizes HTML with DOMPurify; caps parse and mermaid caches; throttles streamed parsing; injects controls after render.