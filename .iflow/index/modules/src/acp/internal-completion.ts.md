## Responsibility
Builds internal pure-text completions with a fallback chain for disabling model thinking.

## Coupled files
Imports `./complete.js`, `./models-query.js`, `../../shared/url.js`.

## Contract
Exports `createInternalCompletion`, `InternalCompletion`, `THINKING_DISABLED_EXTRA_BODY`, `DISABLE_THINKING_EXTRA_BODY`.

## Invariants
Winning disable-thinking shape is latched by `baseUrl\0model`; 4xx or empty-content advances shape.