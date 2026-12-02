## Responsibility

Settings MCP section for listing, editing, validating, and browsing MCP entries and status.

## Coupled files

Bounded outline omits import paths; uses `useChat` and `useSettingsHeader` plus shared MCP types.

## Contract

Exports `McpSection`; handles entry validation, JSON parsing, transport/args/env/header editing, and catalog forms.

## Invariants

Keeps edit/detail/delete state locally; loading is `null`; discovery state derives from `status.discoveryState`.