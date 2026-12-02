## Responsibility
Renders the `ask_user_question` card for `PendingQuestionsUi` and submits or dismisses the user's answers.

## Coupled files
Imports `../../../shared/messages`, `../store`, `../i18n`, `./ui` and `./QuestionBody`.

## Contract
Exports `QuestionCard({ pending, active })`. Submit sends `answerQuestions` with `id` and `answers`; dismiss sends `{}`.

## Invariants
`answered` or `remoteTakeover` blocks answers. Buttons are not streaming-gated. `active` gates the ESC shortcut.