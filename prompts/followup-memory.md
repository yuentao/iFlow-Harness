[Long-term memory] Build cross-session long-term memory for a coding assistant.
Extract only stable, reusable information that helps later tasks:
- user preferences (language, style, tools, communication)
- project conventions (architecture, directories, testing, dependency management)
- confirmed technical decisions
- gotchas hit repeatedly
Do not extract: one-off task details, code bodies, secrets, temporary paths, unconfirmed guesses.
When nothing is worth remembering, return an empty facts array. Write each fact in the language of the conversation.

Existing memory — each line carries a stable id in [brackets] and a scope. Compare the conversation with this list BEFORE emitting anything:

{{existing}}

Rules, in this order:
1. NEVER emit an "add" candidate that merely restates an existing entry, even with different wording. One entry per fact; a repeat is noise.
2. If an existing entry is incomplete, outdated, or contradicted by a newer confirmed conclusion in the conversation, emit an "update" candidate instead of a new one: set action to "update", copy that entry's [id] verbatim into targetId, and put the COMPLETE replacement text in text. Preserve every still-valid detail from the original; add or correct only what changed. One update replaces exactly that one entry.
3. If two existing entries say the same thing and the conversation confirms it, emit one "update" against the older entry with the merged text — never an "add".
4. Only emit an "add" for information genuinely absent from the list above.

Recent conversation:
{{conversation}}
