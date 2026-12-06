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
  their own design or one shared with their team (`courses.shared.$id`). The target must have
  room for the kind (`acceptsCard`, which reads `canAdd`: a single lesson or test holds one card,
  so it offers no duplicate either). Each outcome the card uses gets a choice: one of the target's
  (`suggestOutcomes` proposes the one with the same text) or `NEW_OUTCOME`. Only when an outcome
  has no twin does the server answer with a question (`CopyAsk`) that the card shows. The week
  comes along only where the target has weeks, a discipline only by the same name; linked work,
  lesson runs, reviews and improvements stay with the original.

### Into a course and out again (Ontwerpen per vorm, deel 6)

Pure in `app/lib/courses/place.ts`, forms in `coursePlacement.server.ts`, writes in
`repositories/coursePlacement.server.ts` (one transaction each).

- `place-in-course` (`placeInCourse`, settings tab, `PlaceInCourse`): a workshop, single lesson or
  single test into a course (`isLoose` → `isCourse`), all its cards, optionally into one week.
  Every outcome of the design gets a choice, as with "Kopiëren naar" (`suggestPlacement`, the
  question `PlaceAsk`). **Move** keeps the ids (`cloneCard` with `keep`), so `course_links`,
  `lesson_runs` and `agent_reviews` (with their `review_decisions`) move to the course; the reviews
  are dated before the course's own so the course keeps showing its own latest. The design and its
  members, teams and shares are removed; it lands on the course with the flash `designPlaced`.
  **Copy** gets fresh ids and leaves linked work, runs, reviews and improvements with the original.
- A workshop becomes a `CardBlock` in `CourseData.blocks` (name and schedule), and its cards carry
  `blockId` (optional, no migration; the schema refuses a dangling one). The board shows
  `BlockTag` ("Workshop: …"); a copy or duplicate to another design drops `blockId`.
- `detach-card` (`detachFromCourse`, "Losmaken" in `CardActions`): a card leaves the course as a
  single lesson or single test, a card of a block takes the whole block out as the same workshop.
  Ids stay; the outcomes come along as copies (the course keeps its own); the caller's own links
  and lesson runs of those cards follow, a colleague's links stay with the course at no card.
  The new design is the caller's; the context profile only when they own the course.
- Who may (deel 7): only who would lose something takes it away. A move is for the owner of the
  design (into a course they own or co-own), a detach for the owner of the course. Co-owners and
  editors copy. Enforced in the repository and the form handler; the UI only hides.
- A colleague's workshop, single lesson or single test shared with the team (P28.4) can be copied
  whole into an own course from `courses.shared.$id` (`placeAction` without a role: copy only).

### Where a copy comes from (deel 7)

A copy is its own version; nothing is linked live. `Activity.copiedFrom` / `Assessment.copiedFrom`
(`CopyOrigin`: design id, card id, name, day; optional, no migration) is set by `copyCardTo` and by
`placeInCourse` in copy mode (`originOf`, `app/lib/courses/origin.ts`); a move, a detach and a
duplicate keep what the card had. The board shows it with `OriginTags` (`CardOrigin.tsx`):
"Kopie van <ontwerp> (dag)" on a copy, and "Gekopieerd naar <ontwerpen>" on the original, from
`copiesByCard` over the designs the viewer works on (`cardOrigins`). A design is a link only when
the viewer can open it; a colleague's copy the viewer cannot see stays unseen.

## Method, learning strategy and on site or online (step 4)

- `Activity.place` (`on-site` | `online`) is an optional field of the course JSON: no migration.
- `app/lib/methods/goals.ts` is the lookup table behind "Wat wil je bereiken?" (Bastiaan's table,
  catalogue ids only) and `methodsForStrategy`, the catalogue's methods per learning strategy;
  spaced practice offers the retrieval methods, since spacing is a way to plan.
- `designBalance` (`app/lib/courses/balance.ts`) counts per strategy the lessons that use it and
  the lessons per place. Pure and advisory; `DesignBalance` shows it.

No step here calls an AI model.

## A design per form (step 6)

`CourseData.size` (`course` | `workshop` | `lesson` | `test`, absent is a course) is one optional
field of the course JSON: no migration. What each form asks lives in one place, `sizeShape`
(`app/lib/courses/size.ts`), and every screen and check reads that shape instead of the size:

| | weeks | lessons | tests | every outcome tested by | study load (EC, weights) |
| --- | --- | --- | --- | --- | --- |
| course | yes | yes | yes | a summative test | yes |
| workshop | no | yes | yes | nothing (a test is extra) | no |
| lesson | no | yes | no | nothing | no |
| test | no | no | yes | any test, formative or summative | no |

- `checkAlignment` asks `outcome-not-taught` only where there are lessons, `outcome-not-assessed`
  only where `assessedBy` says so, and `weights-not-100` only with a study load.
- `courseProgress` walks only the steps of the form: details (EC) with a study load, tests with
  `assessedBy`, lessons where there are lessons, weeks where there are weeks.
- The AI's test programme and lesson series (`canDesignAssessments`, `canDesignLessons`) are
  planned over weeks, so they are offered to a course only.
- A new design asks "Wat maak je?" first (`NewDesignFields`, the dialog opens on it), then name
  and context, then only the fields in that form's `asks`, each with the label of the place it
  fills (schedule, lesson card, test card). `newDesignData` (`app/lib/courses/newDesign.ts`)
  reads only those and turns them into the start data. A workshop and a single lesson keep
  length and group in `schedule` (a workshop also its delivery), a single lesson its place on
  its card. A single lesson or single test (`single`) starts with its one card, named after the
  design; `canAdd` offers no second one, and `isEmptyCourse` still counts that card alone as
  empty, so the design start stays.

## Settings per form (step 6)

What the settings tab of a design holds per form lives in `sizeSettings`
(`app/lib/courses/sizeSettings.ts`), beside `sizeShape`: the details beyond name, context and form
(a course its EC and start date, a single test its study year and examiners), the schedule fields
(a course all five, a workshop length, group and delivery mode, a single lesson length and group
with its place on its card, a test none),
the blocks below (`settingsSections`) and what the copy for a next time asks. `CourseSettingsTab`
renders the blocks in that order; a block the form leaves out still shows while it holds something
(disciplines, members or teams, a programme), so nothing goes out of sight.

- **Changing form** (`sizeRefusals`): refused while the design holds what the new form cannot show:
  tests for a single lesson, lessons for a single test, more than one card where `single`, and a place
  in a programme or learning line for anything but a course. The radio is disabled with the reason;
  `saveCourseSettings` (`app/server/courseSettings.server.ts`) refuses it as well.
- A single test's study year and examiners go with the `settings` intent through `set-module`; the
  module details its form does not send keep their value.
- The coverage matrix shows only when the design has tests.
