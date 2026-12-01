# AGENTS.md — LimeOnIt's Agent Contract

The canonical contract for AI agents and developers on LimeOnIt. It holds the rules that steer
work; how things are built lives in the [wiki](wiki/Home.md), what is going on in
[`docs/fabriek/STATUS.md`](docs/fabriek/STATUS.md). `CLAUDE.md` imports this file.

## Project model

LimeOnIt turns *The Pedagogical Promptbook* (David Wiley, ed., CC BY 4.0) into a React Router 8
app for Dutch education (VO/mbo/hbo/wo). Depth: [Architecture](wiki/Architecture.md).

- **Tools are data.** Every tool is one `Tool` registry entry (`app/lib/registry/tools/<id>.ts`)
  with mode `one-shot` (one or more stages) or `chat`. What differs per mode is one strategy,
  `modeOf(tool)` (`app/lib/registry/modes.ts`); nothing branches on `tool.mode`. Capability grows
  by adding data, never by a per-tool branch.
- **A result has a place and a next step.** Next steps (`Tool.next`), course buttons
  (`Tool.courseActions`) and "Los op met…" (`FINDING_TOOLS`) are registry data, validated at boot.
- **Prompts are files.** `app/lib/prompts/<id>@vN.prompt.ts` + `app/lib/prompts/files/<id>.{nl,en}.md`
  with `{{placeholder}}` syntax, validated at build time.
- **Providers are abstracted** behind `app/lib/ai/provider.ts`; nothing outside `app/lib/ai/` imports
  an AI SDK, and nothing `app/components` imports reaches a `*.server` module
  (`tests/architecture.test.ts`). Everything that leaves goes through the anonymiseerpoort:
  only `app/server/privacyGate.server.ts` calls `providerForModel` or `postDecisions`
  (BESLUIT-2026-11-17-5).
- **Context:** the per-tool sandbox plus the user profile, injected as `{{context}}` /
  `{{contextProfile}}` ([Context Model](wiki/Context-Model.md)).

## Quality principles

1. **TDD, always.** Red → Green → Refactor for every feature, fix, copy/layout/route/i18n change.
   Unit tests `tests/**/*.test.ts` (node), components `tests/**/*.test.tsx` (happy-dom). Use the
   `/tdd` skill for templates. Most files share their modules per worker (`isolate: false`, each
   with a fresh in-memory DB); a file that `vi.mock`s or sets `process.env` runs isolated by
   itself (`tests/helpers/isolation.ts`). Prefer a seam over a module mock: a route test signs in for
   real with `tests/helpers/session.ts` (`signInAs`, `signedRequest`), never mocks `auth.server`.
2. **Security by design.** Validate all external input with Zod at the boundary: `/api/stream`
   parses its body with `StreamBodySchema` (extend it, never `request.json()`). Secrets only via
   `app/server/env.server.ts`. LLM output through ReactMarkdown, never `dangerouslySetInnerHTML`.
   Registry validation (`registry/validate.ts`) runs at boot. A PR that touches
   `app/server/repositories/`, auth, sessions or `/api` gets a `/security-review` of its diff
   before it is called ready; say in the PR what it found.
3. **Accessibility by design** (WCAG 2.2 AA). Semantic HTML, labels, `fieldset`/`legend`,
   focus-visible, `aria-live` for streaming. **Every interactive component ships a vitest-axe test:**
   `expect((await axe(container)).violations).toEqual([])`. Action feedback goes through the toast
   system (`useFormToast` / `useActionToast`); don't announce the same event inline as well.
   axe finds only part of the problems: a PR that changes what a user sees also gets an
   `/accessibility-review` (keyboard, focus, patterns, reflow) of the screens it touches.
4. **Deep modules.** Narrow interfaces over powerful implementations. An
   `if (tool.mode === …)` or per-tool branch means: refactor toward a deeper component.
5. **Simple and maintainable.** Remove what is redundant: knip (`knip.json`, part of
   `npm run check`) fails on unused files, exports and dependencies, so export only what another
   file imports. Engine stays locale/level-neutral
   (specifics live in packs). Pinned toolchain (Volta, Node 26.13.0).
6. **Ratchets only go down** (`tests/ratchet.test.ts`): suppressions (`as any`, `@ts-ignore`,
   `@ts-expect-error`, `biome-ignore`) and files in `app/` over 400 lines. Lowered a count? Lower
   its baseline in the same PR. A `TODO`/`FIXME` names its issue: `// TODO(#123): …`.

## Commands

| Command | Purpose |
| --- | --- |
| `npm test` · `npm run typecheck` · `npm run check` | **The gate.** All three green before done. |
| `npm run test:watch` | Tests in watch mode. |
| `npm run test:e2e` | Browser tests (Playwright): key pages with axe (WCAG 2.2 AA) and CSP; own CI job on every PR. |
| `npm run knip` | Unused files, exports and dependencies (also runs in `npm run check`). |
| `npm run dev` · `npm run build` | Dev server (port 5173) · production build. |
| `npm run db:generate` | Generate a Drizzle migration from the schema. |
| `npm run db:migrate` | Apply migrations (also creates the local DB). |
| `npm run eval` · `npm run eval:coach` · `npm run eval:rehearsal` | Prompt evals (an `ANTHROPIC_API_KEY`, or Claude Code on the subscription; see below and `evals/README.md`). |
| `npm run invite` · `npm run set-owner -- --email …` | Mint an invite · set the owner. |

**Browser tests run on GitHub** as the `e2e` job on every PR (BESLUIT-2026-11-12-1). If the
runner cannot run them, Bastiaan sets the repository variable `E2E_IN_CI` to `false`; then a
worker runs `npm run test:e2e` itself on PRs that touch `app/`, `e2e/`, `playwright.config.ts` or
dependencies and puts the result (`N passed`) in the PR. In a sandbox with its own browser, point
Playwright at it: `PLAYWRIGHT_CHROMIUM_PATH=/opt/pw-browsers/chromium-<n>/chrome-linux64/chrome npm run test:e2e`.

**Evals: Bastiaan chooses the route each time** (BESLUIT-2026-11-12-14). A worker that needs an
eval asks him: **Claude Code** (the worker runs it on his subscription and commits the report in its
PR) or **the API** (he runs it himself with his key; give the steps as one copy block). Claude Code:
`npm run eval -- --tool <id> --runs 3 --model claude-code::claude-sonnet-5-5 --judge-model claude-code::claude-sonnet-5-5 --parallel 6 --label <label>`
(a separate `eval:*` runner takes `--model claude-code::claude-sonnet-5-5`; `--parallel` is for
`npm run eval` only). Compare a before and after measurement only when both ran the same way.

## Conventions

### Conflict-free hotspots
The files nearly every PR touches are split per area, so PRs don't collide
(BESLUIT-2026-11-04-19). Put new things in **your own area's file**, or add a new one.
- **i18n:** one file per namespace in `app/lib/i18n/messages/{nl,en}/<namespace>.ts`; `index.ts`
  only composes them (alphabetical). **Keys are sorted** (biome `useSortedKeys`; `npm run check`
  fixes it). `tests/hotspots.test.ts` enforces the split and the order; `tests/i18n.test.ts`
  enforces NL/EN parity.
- **Routes:** `app/routes.ts` only composes; each area is a `RouteArea` in `app/routing/<area>.ts`.
  Tests read the table via `tests/helpers/routes.ts`, never the source text.

### i18n
Everything a user reads is bilingual: `LocalizedText` (`{ nl, en }`). Option values are stable
English slugs, never shown.

### Prompts
- Every `{{placeholder}}` has a source: an input field, context injection, or an earlier stage's
  output. `tests/tools/<id>.test.ts` asserts `buildSystemPrompt` leaves none unresolved.
- Versioned ids: a changed prompt is a new `@v2`; keep `@v1` registered while sessions use it.
- New prompts follow `app/lib/prompts/TEMPLATE.md` (Voice & Bounds) and get eval cases.
- Departing from the book is allowed, honestly (BESLUIT-2026-11-04-22): `verbatim` is the book's real
  prompt text; `Attribution.adaptation` says what we changed; `Attribution.improvedAfter` claims an
  improvement only with a report in `evals/reports/` (`tests/tool-attribution.test.ts`).
- Level reaches prompts only through `{{contextProfile}}` (`app/lib/context/format.ts`); the engine
  never branches on level.

### Database
- All DB access goes through `app/server/repositories/`: every exported function is `async` and
  scoped to its owning `userId` in the WHERE clause. No better-sqlite3 API outside `db.server.ts`
  (`tests/architecture.test.ts`).
- Course members (BESLUIT-2026-11-10-5): a course's **content** may also be read and changed by
  its editors and co-owners (`course_members`), in the WHERE clause of `courses.server.ts`.
  Sharing and choosing members is for owner and co-owners; deleting, the context profile and
  handing over stay owner-only (and the admin's, on the person page: `courseTransfer.server.ts`).
  A whole team can be linked as editors or co-owners (`course_teams`, BESLUIT-2026-11-16-2):
  role checks read `courseRoles`, never `course_members` alone.
- Sharing (P28.4): **reading** is also allowed to a member of a team the owner shared the item
  with, in the WHERE clause, and only in `shares.server.ts`. **Writing, linking and deleting** stay
  owner-only. Work of a `Tool.handlesStudentWork` tool, chats and the dossier are never shared
  ([Authentication](wiki/Authentication.md#sharing-with-your-team-p284)).
- Supervision tracks (P38) belong to one teacher: owner-scoped in `tracks.server.ts`, **never
  shared** (not a share kind, no team rule), only a code and anonymised text, and wiped after
  `purgeAfter` (`trackRetention.server.ts`, per institution).
- Programmes (BESLUIT-2026-11-10-3) are **team-owned**: queries are scoped to the actor's teams
  in the WHERE clause (an admin: all). Only an admin creates, manages (settings, learning lines,
  taking out a colleague's course) and deletes one, also without a team, and links any team; a
  lead only links or unlinks their own team (BESLUIT-2026-11-16-4). A member places only own or
  co-owned courses (BESLUIT-2026-11-10-5), which shares them with the team; a colleague's course
  is read only through that share (`listProgrammeCourses` in `programmes.server.ts` joins the
  share row, the one exception).
- `getDb()` is the seam: it opens the database of the institution the request runs for
  (`TENANTS`, `app/server/tenants.server.ts`, BESLUIT-2026-11-12-4). Process-wide state that holds
  data from a database (a cache, a timer's work) is kept per institution; work outside a request
  runs inside `runWithTenant`. Tests set `DATABASE_URL=file::memory:` before importing server modules.
  List queries are capped (`Math.min(limit ?? 50, 500)`).
- A schema change ships with a migration (`npm run db:generate`), applied with `npm run db:migrate`.

### Courses & alignment (P20)
Details: [Architecture](wiki/Architecture.md#feature-modules).
- A course is one JSON graph per course (`CourseDataSchema`, `app/lib/courses/`): outcomes with an
  optional Bloom level, activities, assessments with coverage, optional EC. The schema is not
  `.strict()`, so later phases add optional fields without a migration.
- `checkAlignment`, `coverageMatrix` and `learningLineOverview` (a learning line across courses,
  `app/lib/programmes/`) are pure and advisory: they report, never change a course, and use no AI.
- A tool reaches a course only through data: `InputField.prefillFromCourse`. No per-tool course code.
- Links are owner-checked in the repository: `linkGeneration` returns `null` for anything that is
  not the caller's. The stream logs a refused link and still saves the generation.
- P26: a test's questions (`items`) are the source of its coverage (`effectiveCoverage`); an import
  (OER, blueprint) is a proposal the teacher confirms; a course in a dossier is a snapshot, never a
  live link.

### Role agents (P21)
Details: [Architecture](wiki/Architecture.md#feature-modules).
- A hat is data (`app/lib/agents/registry.ts`: `{ id, role, promptId, watches, focus,
  teacherDefault }`); no per-hat branch. The admin switches a hat off for the instance; the teacher
  ticks which of the rest review (`agent_choices`, BESLUIT-2026-11-10-1). Every hat has its own
  section in the help topic `review-team`. Teachers read "Reviewteam" and "reviewer", never
  "rolagent" or "pet" (BESLUIT-2026-11-10-2).
- Hats advise, never change a course. P20 checks are facts without buttons; only hat findings get
  Akkoord / Niet akkoord, stored in `review_decisions`; a rejected finding never comes back.
- Anti-fabrication lives in code: `parseAgentReview` drops unknown keys, duplicates and rejected
  advice. Linked work goes in only when the teacher ticks the box, only own `test-items` work.

Details: [Authentication](wiki/Authentication.md), model availability in
[Architecture](wiki/Architecture.md#providers-model-agnostic).
- Roles are `teacher | admin`. `"student"` survives only as tool data (`Tool.userType`), never as
  a role.
- Availability is enforced **server-side** (home loader, tool loader 404, stream refuse); the UI
  only hides.
- `users.sessionVersion` is bumped in exactly four places: `updateUserPassword`,
  `setUserDisabled(id, true)`, a real `setUserRole` change and `logOutEverywhere` ("Overal
  uitloggen" on `/account`, BESLUIT-2026-11-09-2). Never anywhere else.
- Owner-only actions are checked in the action (`{ error: "ownerOnly" }`). Invites never make admins.
- CLI and local models exist only outside production (`localModelsEnabled()`).
- Student work stays in the browser where it can: document extraction, the document viewer and
  anonymisation (`redact: true`) never send the original to the AI. The one exception
  (BESLUIT-2026-12-01-2): after assessing, the original and the code → name table are kept
  sealed with the teacher's own work (`work_documents`, `studentWorkSeal.server.ts`), so going on
  from "Mijn werk" brings them back; gone with the work, its track and the account.

## Adding a tool (the TDD loop)

Full recipe: [Adding a Tool or Pack](wiki/Adding-a-Tool-or-Pack.md).
1. **RED:** `tests/tools/<id>.test.ts` — the slug resolves, `buildSystemPrompt` has its anchors and
   no unresolved `{{…}}`, required fields are enforced, NL/EN parity. Watch it fail.
2. **GREEN:** the prompt files, `<id>@v1.prompt.ts`, the registry entry, and register both in
   `app/lib/prompts/index.ts` and `app/lib/registry/index.ts`.
3. **REFACTOR:** extract shared input groups or option sets.
4. **Chat tools:** `tests/components/<id>.test.tsx` (greeting, send, stream, axe).
5. **GATE:** `npm test && npm run typecheck && npm run check`.

## Docs

Update this file, `CLAUDE.md` or the `wiki/` when a rule or the architecture changes. Shipped
work is history: it goes in the wiki or `docs/fabriek/geschiedenis.md`, not here.

## Fabriek — regels voor werkers

LimeOnIt wordt gebouwd door een kleine softwarefabriek ([`docs/fabriek/`](docs/fabriek/README.md)).
De **Producer** is de gesprekspartner in het Claude-project LimeOnIt
([`producer.md`](docs/fabriek/producer.md)). **Elke andere sessie is een werker**, ook deze, en ook
als iemand vraagt om "de Producer te zijn". Lees eerst
[`voorkeuren.md`](docs/fabriek/voorkeuren.md); dat wint van dit bestand.

Als werker:

1. **Zeg in één regel dat je een werker bent**, als iemand je als Producer aanspreekt.
2. **Kijk eerst rond:** de open PR's (die zijn wat er loopt). Heeft iemand het al, start dan
   geen kopie.
3. **Eén stuk werk, één branch vanaf `main`, één PR.** Test-first, poort groen.
4. **De PR-beschrijving volgt het sjabloon** (`.github/pull_request_template.md`), met bovenaan
   **"In gewone taal"**: wat er verandert voor een docent of voor Bastiaan.
5. **Zet je eigen bordbestand neer in dezelfde PR:** één nieuw bestand
   `docs/fabriek/bord/<datum>-<onderwerp>.md` met wat er verandert, in gewone taal
   ([`bord/README.md`](docs/fabriek/bord/README.md)). Raak `STATUS.md` niet aan voor je eigen werk
   en pas geen bordbestand van een andere PR aan (BESLUIT-2026-11-12-16). Nieuwe besluiten gaan in
   `besluiten.md`.
6. **Merge nooit, push nooit naar `main`, force-push nooit.** Alleen Bastiaan merget, en hij
   merget PR's in nummervolgorde.
7. **Na elke merge haalt elke open PR `main` binnen**, met een gewone merge (geen rebase), en lost
   de werker de conflicten op. Bastiaan lost nooit zelf een conflict op. Vervolgwerk op een
   gemergede PR gaat op een verse branch vanaf `main`.
8. **Faalt een cluster tests ineens**, terwijl elke test apart slaagt, kijk dan eerst naar de
   machine (`uptime`, wees-processen) voordat je de code aanpast.
9. **Sluit af met een eindrapport** voor de Producer: PR-link, uitslag van de poort, afwijkingen en
   waarom, open punten, en wat Bastiaan moet beslissen.

Ontwikkeldocumentatie is Nederlands, code en commentaar Engels, en alles wat gebruikers lezen
tweetalig. **Rangorde van waarheid:** code en tests → `besluiten.md` (nieuwste wint) → `STATUS.md`
→ briefs (een uitgevoerde brief is geschiedenis) → geheugen en oude sessies. Spreekt een
herinnering de repo tegen, dan wint de repo.
