# Design routes

The design routes (BESLUIT-2026-11-30-1) make LimeOnIt simpler: everything a teacher makes is one
design with six building blocks (learning outcomes, test, learning strategy, methods, schedule and
material), and the app proposes while the teacher ticks and steers. This page describes what is
built; the plan and the decisions are in `docs/fabriek/besluiten.md` (BESLUIT-2026-11-30-1 to -10).

## The course page opens on the design (step 2)

`app/lib/courses/tabs.ts` has three tabs: `design`, `check` and `settings`. The five former tab
names (`overview`, `outcomes`, `plan`, `documents`) are still read and linked: `courseTab` and
`courseTabHref` map them to the tab that holds them now, so old links, bookmarks and callers keep
working. `courseProgress` points every step at the design (`#course-outcomes`, `#course-board`)
except the course details (`settings#course-settings`) and the check.

- **Design:** the wizard steps, the progress, `OutcomesSection` (each outcome says in how many
  lessons and tests it comes back) with `DesignBalance` beside the board (`ActivitiesSection`),
  and the import.
- **Check:** unchanged.
- **Settings:** the course details, schedule, disciplines, documents, evidence, linked work,
  programmes, sharing, members and the copy for a new run.

## The lesson as a card (step 3)

`ActivitiesSection` is the board: the lessons and tests per course week (`weekPlan`), each as a
card, those without a week at the end, and the forms to add a lesson or a test below it.

- `LessonCard` puts the lesson's own fields in one `AutoSaveForm` (`update-activity` with every
  field, so nothing is cleared): goal, "Verplaats naar week" (`weekChoices`: the schedule's weeks
  and one past the last week in use), the place and the outcomes are visible; title, kind, hours
  and discipline wait under "Meer". Then `LessonMethods` (methods, the AI proposal, "Geef deze
  les"), `MethodPicker`, the material (linked work) and "Verdiep met" (`DeepenWith`, the
  registry's course tools).
- `TestCard` keeps "Bewerken" for a test (its coverage carries a Bloom level per outcome), with
  the question matrix, the documents and "Verdiep met".

### Duplicate, switch off, copy to (Ontwerpen per vorm, deel 5)

A card as a unit lives in `app/lib/courses/cards.ts` (pure); `courseCards.server.ts` parses the
forms and saves. `CardActions` sits at the foot of every open card.

- `Activity.inactive` / `Assessment.inactive` (optional, no migration): the card stays on the
  board, grey and dashed (`ItemCard inactive`), and counts nowhere else. Every check, count and
  document reads the design through `activePart(data)`: `checkAlignment`, `coverageMatrix`,
  `courseProgress`, `designBalance`, the week count on the board, `teacherWeek`, `courseToIcs`,
  `moduleGuideDoc`, `moduleHandbookDoc` and the review team's input. New code that counts cards
  does the same.
- `duplicate-card` puts a copy right after the card, `<title> (kopie)`, with fresh ids for the card,
  its questions and its parts, always active. `set-card-active` switches it off or on. Both are for
  whoever may change the design's content (owner, co-owner, editor), like adding or removing.
- `copy-card-to` (`copyCardTo`) copies into another design the caller may change (`getCourse`), from
  their own design or one shared with their team (`courses.shared.$id`). The target's size must
  hold the kind (`acceptsCard`). Each outcome the card uses gets a choice: one of the target's
  (`suggestOutcomes` proposes the one with the same text) or `NEW_OUTCOME`. Only when an outcome
  has no twin does the server answer with a question (`CopyAsk`) that the card shows. The week
  comes along only where the target has weeks, a discipline only by the same name; linked work,
  lesson runs, reviews and improvements stay with the original. Deel 6 (moving a single lesson,
  test or workshop into a course) builds on `copyCardTo`.

## Method, learning strategy and on site or online (step 4)

- `Activity.place` (`on-site` | `online`) is an optional field of the course JSON: no migration.
- `app/lib/methods/goals.ts` is the lookup table behind "Wat wil je bereiken?" (Bastiaan's table,
  catalogue ids only) and `methodsForStrategy`, the catalogue's methods per learning strategy;
  spaced practice offers the retrieval methods, since spacing is a way to plan.
- `designBalance` (`app/lib/courses/balance.ts`) counts per strategy the lessons that use it and
  the lessons per place. Pure and advisory; `DesignBalance` shows it.

No step here calls an AI model.
