# Architecture

How LimeOnIt is built today, and why the design already supports the global
[Vision](../docs/VISION.md). For the canonical current-state summary see the
[README](../README.md); this page goes deeper and connects the pieces.

---

## The one idea: **tools are data, not code**

A *tool* is a declarative description, not a hand-written page. A `Tool`
(`app/lib/registry/types.ts`) carries:

- **`inputs`** — the fields, from which the form is rendered automatically
  (see `DynamicForm`). The form is calm (`arrangeFields`, `app/lib/forms/arrange.ts`): it asks
  the required fields; a field the app fills itself (`prefillFrom…`) and that holds a value is
  one line under *Al ingevuld* with *Wijzig*; the other optional fields wait under *Meer*. A
  field the teacher types in never moves. Nothing is removed, so this needs no registry change.
- **`stages[]`** — one or more generation steps. A one-shot generator has a single
  stage; a multi-step tool (e.g. the 4-stage Cognitive Architect) chains stages,
  where later stages pull earlier outputs via **`consumes`**. A dependency can name a
  **`derive`** (`app/lib/template/derivations.ts`): the placeholder then gets something
  computed in code from that output, such as Toetsvragen's `question-plan` (one line per
  question with its row, level, type and points, from the blueprint table).
  A stage's output can name a **`computed`** note (`app/lib/template/computations.ts`): a
  line computed in code from the finished result and shown under it, labelled as not from
  the AI, such as the leercheck's `engagement-index` (the score out of 18, P31.3). A number
  never depends on the AI's arithmetic. It can also name a **`guard`**
  (`app/lib/template/guards.ts`): the output cleaned in code, by the stream before it is saved
  and by the result view before it is shown, such as Groepsfeedback's `input-numbers` (a number
  in digits that is not in the input is dropped, P36.2) or `no-judgement` (a line with a grade or
  level is dropped, P39.3).

- **`mode`** — `one-shot` or `chat`. How a tool runs is one **strategy** per kind
  (`modeOf(tool)` in `app/lib/registry/modes.ts`): `chat`, `multiStage` (one-shot with more
  than one stage) or `oneShot`. The strategy knows the turns the model answers (a chat's
  history or one trigger), the language reminder on the last chat turn, the row a run is kept
  in (a chat's session id), whether the workspace fills the page, and whether the work may be
  shared. The tool page picks its workspace from `ToolWorkspace` by that kind. No route or
  component branches on `tool.mode` itself (`tests/architecture.test.ts`).

Adding a tool is therefore *authoring data*, not writing a feature — see
[Adding a Tool or Pack](Adding-a-Tool-or-Pack.md). This is the property that lets
one app scale to many tools, sectors, and countries (see [Context Model](Context-Model.md)).

---

## The prompt pipeline

Prompts live **outside** the code as Markdown, per tool and per language:

```
app/lib/prompts/files/<id>.{nl,en}.md      # the runtime prompt, with {{placeholders}}
app/lib/prompts/book/<id>.md               # the book's prompt, word for word (verbatim)
app/lib/prompts/<id>.prompt.ts             # PromptDef: verbatim original + runtime ref
```

- Each `PromptDef` keeps a **verbatim** original (shown in the UI for CC BY fidelity
  to the Promptbook) and a **runtime** prompt (interview→one-shot, localized,
  with `{{placeholders}}`).
- `getRuntimePrompt(id, lang)` selects the language variant.
- **`buildSystemPrompt`** (`app/lib/template/`) merges: runtime prompt +
  `{{contextProfile}}` + `{{outputLanguage}}` + any consumed prior-stage outputs.
- `validate.ts` checks that **every `{{placeholder}}` has a source** — enforced by
  the test suite.

Generation is streamed to the browser via SSE through the resource route
`app/routes/api.stream.tsx`. That route is also the **access boundary**: it parses
the body with `StreamBodySchema` (Zod), authenticates, and refuses via
`isToolAvailable` (`app/server/availability.server.ts` — instance settings) before any provider call. The registry is
validated at boot (`registry/boot.server.ts`): dev fails fast, prod excludes the bad tool.

The stream (`app/lib/ai/sse.ts`) sends a `: keep-alive` comment every 15 s
(`SSE_HEARTBEAT_MS`), so a proxy such as Cloudflare (100 s without data) never drops a
long answer before its first token. When the teacher closes the tab, the route aborts
the model call: `request.signal` and the stream's `cancel` both reach the provider as
`GenerateOptions.signal`; nothing is saved and the log line says `aborted`.
Leaving inside the app asks first. `AiLeaveGuard` (in `root.tsx`) blocks a navigation to
another page while AI work runs and offers *Laten doorlopen*, *Afbreken* and *Op deze pagina
blijven*. A view that streams (`GeneratorView`, `StageStepper`, `useChatSession`) takes its
signals from `useStreamAborts(busy)`, which registers them with the guard: "keep" lets the
stream finish (the route saves it as usual), "stop" aborts it. A view that closes any other
way aborts its calls, like closing the tab. An aborted call is still counted once, as failed
(`failedCalls`, tokens unknown).

AI actions without streaming (Reviewteam, coach, proofread, framework and course import)
carry a call id from their form (`AiCallField`). `saveIntent` and `saveCourseIntent` run
under it (`runAiCall`, `app/server/aiCalls.server.ts`), and `callPortfolioModel` hands that
signal to `generate`. Leaving alone never stops them, so "keep" saves the result; "stop" posts
the id to `/api/ai-cancel`, which aborts only the caller's own call.

---

## Providers (model-agnostic)

LimeOnIt is not tied to one model vendor.

- **Vercel AI SDK v7** adapter (`app/lib/ai/adapters/aisdk.ts`) — Anthropic, LM Studio,
  and any configured OpenAI-compatible endpoint.
- **Native Ollama** adapter (`app/lib/ai/adapters/ollama.ts`) — streams `/api/chat`, because the
  AI SDK's `/v1` path ignores Ollama's `think` switch. It honours `GenerateOptions.thinking`
  (`false` = answer directly, much faster for chat; `undefined` = model default), drops the
  `thinking` field from the stream so raw chain-of-thought never reaches the answer, and
  attaches images as raw base64. The per-chat toggle sits in `AdvancedSettings` ("Geavanceerd")
  in `ChatView`, shown only for models whose `/api/show` capabilities include `thinking`
  (`PickerModel.supportsThinking`).
- **CLI** adapter (`app/lib/ai/adapters/cli.ts`) — drives local agent CLIs
  (Claude Code, opencode, codex, gemini) as subprocesses (prod-guarded).
- **Dynamic discovery** (`app/lib/ai/discover.server.ts`) — local Ollama/LM Studio
  models are discovered at runtime (queried per `/v1/models`), not hard-coded.
- **Configured endpoint** — a `compat::<model>` id points at any frontier or
  self-hosted model that speaks the OpenAI API (ChatGPT, Gemini, Mistral, GLM,
  DeepSeek, OpenRouter, vLLM, …), via `OPENAI_COMPAT_BASE_URL` /
  `OPENAI_COMPAT_API_KEY` in `.env`. It's a *paid remote* model, so — like Opus —
  it is **not** client-selectable: reachable only as a configured default, never forced from a request body.
- The API providers (id, `api`: `anthropic` | `openai-compatible`, `baseURL`, the *name* of the
  key setting `keyEnv`), the built-in catalog, each model's `settings` (`effort`, `temperature`
  — `null` = never sent —, `maxTokens`) and the default model live in **`config/models.json`**
  (fields in `config/README.md`), validated with Zod when `models.ts` loads: a broken file stops
  the boot with a message naming the problem. Keys stay in `.env`; `env.server#providerSetting`
  reads only `*_API_KEY` / `*_BASE_URL` names. The AI SDK adapter serves every config provider
  and maps `effort` to `providerOptions.anthropic.effort` or `providerOptions.<id>.reasoningEffort`.
  **Prompt caching:** a chat sends the same system prompt and history every turn, so the stream
  sets `GenerateOptions.cacheKey` (teacher and tool) when `modeOf(tool).cachesPrompt`. The adapter
  then follows the provider's `cache`: `"markers"` puts Claude's `cacheControl` on the system
  prompt and on the turn before the last (the last turn carries the language reminder, which is
  gone next turn); `{ key }` sends a SHA-256 of the key in that body field; `"auto"` sends
  nothing. A one-off generation is never cached (a cache write costs more than it saves there).
  Changes made on the admin screen go to the database on top of the file, never into it. `models.ts` holds the `compat::`/local id schemes;
  `provider.ts` routes a model id to an adapter; `credentials.ts` maps a provider
  to the `.env` var it needs (or none, for local/CLI). All keys come from
  `.env` through `env.server` — never hardcoded or read ad hoc.
- **A decision model, not a chat model** (BESLUIT-2026-11-13-2). `decisions` in
  `config/models.json` names TypeSafe's Jev: a provider (`openrouter`), the Decisions API's
  address, the pinned model and its own key setting (`keyEnv`: `JEV_API_KEY`, never the
  provider's chat key; the config refuses that). It is not in the model list, so nobody picks it as the LLM; the code asks it for
  bounded judgments (typed yes/no questions in, probabilities out) and decides in code.
  `app/lib/ai/decisions.ts` is the one POST. Every use asks `jevAccess()`
  (`app/server/jev.server.ts`) first and sends nothing when it is `null`: Jev's one instance switch
  on Beheer → Tools is off (the default; on is the institution's consent, with who and when kept
  on the switch and in the audit log, BESLUIT-2026-11-17-1), Jev is not configured, or its key is
  missing. No team or teacher layer reaches the switch. Uses: the Bloom level in the course import
  (`app/lib/courses/bloomJev.ts`, `withJevBloom` in `courseImport.server.ts`,
  BESLUIT-2026-11-13-1), and the sort of each file in "Bewijs in één keer"
  (`app/lib/portfolio/sortJev.ts`, `jevSorter` in `portfolioBatch.server.ts`), each criterion asked
  whole; a file Jev does not answer goes to the LLM. The course wizard's Bloom check (`bloomCheck`,
  asked through `askJevBloom` in `bloomJev.server.ts`) marks a proposed outcome whose verb Jev
  hears at another level, or at none; the level stays the AI's (`evals/bloom-check`). And a check
  of the import's tests (`app/lib/courses/coverageJev.ts`, `withJevCoverage` in
  `coverageJev.server.ts`, TypeSafe's "verify and escalate"): per test, the passage that names it;
  one yes/no per outcome and one for the kind; code marks a doubted tick or kind "Controleer" and
  never changes a tick (`evals/coverage-jev`). A call is metered in `ai_usage` under its
  provider at the cost Jev reports. The evals build their requests with these modules, so they measure what the app sends.
- Default model: `default` in `config/models.json`, read as `DEFAULT_MODEL` (`models.ts`). It is the
  only place a model is chosen: every tool's `defaultModel` and the eval judge point at it, and
  `tests/model-ids.test.ts` fails on a model id written anywhere else in `app/` or `scripts/`.
- **Model management (admin, "Tools en modellen").** An admin adds a model of any connected
  provider on screen (`app/lib/ai/providers.ts`: Anthropic, OpenAI, Google, Mistral on their
  OpenAI-compatible address, or the own `OPENAI_COMPAT_BASE_URL`); a provider is *connected*
  when its key is in `.env` — keys never enter the database or the screen. An added model gets
  the id `<provider>/<apiId>`. **Upgrade** puts an old model in `retiring` with a successor:
  new work (pickers, tool defaults, stage pins, allow-list, own and team sets) goes to the
  successor at once, a running conversation may finish on the old id. **Finish** makes it
  `retired`: every request naming it is served by the successor. **Undo/restore** makes it
  active again. An added model can be **edited** (name, effort, temperature, switches; never
  its provider or API id, which make its id) and **removed** only while nothing has used it
  (`generations`, `agent_reviews`, `ai_usage`, its rollup) and no setting names it (the
  institution's, a teacher's or a team's set, default or expensive models; the allow-list and
  its price go with it), and it is not part of an upgrade (`modelEditAdmin.server.ts`,
  `repositories/modelReferences.server.ts`, BESLUIT-2026-11-18-6). A used model is phased out
  with an upgrade instead, so old results keep their model's name. The registry is one
  `instance_settings` JSON (`modelRegistry`), parsed by `app/lib/ai/modelRegistry.ts` and
  installed into the catalog by `modelRegistry.server.ts`, so every `resolveModelInfo` call
  sees it; `currentModelId` / `forwardRetired` in `models.ts` follow the upgrade chain and
  `modelAvailability.server.ts#servedModelFor` (via `availability.server`) decides the model of a stream request.
  An admin can also **add a provider** (name, API kind, address; `addProvider` in
  `modelRegistry.ts`). It sits in the same registry on top of the config's providers
  (`listProviders`/`getProvider` in `models.ts`). Its id and key setting are derived from the
  name (`<ID>_API_KEY`) and may never equal a config provider's, so a key cannot be sent to
  another address. Internet addresses must be https; plain http only to a host on the own
  network (`isPrivateHost`), which may also need no key. Such a provider is an API provider,
  not a local one, so it works in production. It can be removed while no added model uses it.
  The page has three tabs in the URL (`?tab=tools|models|providers`, `admin.tools.tsx`): one
  page, so no extra admin route (BESLUIT-2026-11-03-14).
- **Availability (P4/P13/P14/P18).** Which models a caller may *pick* is an OVERRIDE:
  the instance sets `enabledModels`; a teacher with their own `assignedModels` gets
  exactly that set instead (it replaces the instance and may be wider); no own set =
  follow the instance; teams can narrow the instance with their own sets (P28.3, see
  [Authentication](Authentication.md#parts-tools-and-models-per-team-p283)); an admin
  always gets the instance set. An own set that is
  empty after filtering counts as not set. `modelAvailability.server.ts#isModelSelectableForUser`
  is a membership walk, so it also gates a volatile `ollama::…` id without
  enumerating any local server. Opus-class + `compat::` stay server-only.
  **CLI agents and local (Ollama/LM Studio) models exist only outside production**
  (`localModelsEnabled()` in `env.server.ts`, i.e. `NODE_ENV !== "production"`): in
  production they are not offered, not discovered and not executed. The pilot runs on
  `npm run dev`, so they work there; `npm start` and the Docker image do not have them.
  The gates only bound what an admin/teacher may *offer*.
- **Default model in layers (BESLUIT-2026-11-18-4).** What a tool starts on is not
  `default` in `config/models.json` (that is only the last resort for a fresh install) but
  `effectiveDefaultModel` (`modelAvailability.server.ts`): the person's own default
  (`defaultModel:<userId>` in `instance_settings`, set on `/account` or by the admin on the
  person page), then their teams' (`TeamSettings.defaultModel`, first by team name; set by
  the admin or the lead), then the institution's (`defaultModel`, Beheer → Modellen). Each
  counts only when its model is selectable for that person, so a default never widens what
  they may use. The tool page and the rehearsal hand the client a tool with that
  `defaultModel` (`withDefaultModelFor`); `servedModelFor` uses it when a request names no
  model; a stage pin still wins.
- **Expensive models per team or teacher (BESLUIT-2026-11-18-5).** A model that is not
  `clientSelectable` (Opus-class) is never in the instance list, but the admin can switch it
  on for one teacher (`extraModels:<userId>`, person page) or one team
  (`TeamSettings.extraModels`, an admin-only intent on the team page; a lead's saves keep it).
  `grantedSet` adds those on top of what the teacher may pick, in `getSelectableModelIds` and
  `isModelSelectableForUser`; anywhere else such a model stays out. Only grantable ids are
  stored (`isGrantable` in `modelCatalog.server.ts`), and the default layers above may then
  name it.

- **Measuring AI use (usage dashboard, PR A).** Every adapter reports a call's tokens in one
  shape, `TokenUsage` (`input` uncached, `cacheRead`, `cacheWrite`, `output`, `reasoning`), via
  `normalizeUsage` (`app/lib/ai/usage.ts`): Anthropic reports uncached input apart from cache
  reads and writes, OpenAI-compatible providers a total with a cached share, Ollama no cache;
  `input + cacheRead + cacheWrite` is always the whole prompt. `generate` returns it; a stream
  hands it to `GenerateOptions.onUsage` once it ends. `meterCall` (`app/server/aiMeter.server.ts`)
  is the one place a call is counted: the daily quota (`usage`, now with real output tokens) and
  `ai_usage`, one row per user, UTC day, source (tool slug or a fixed source such as
  `portfolio-coach`) and model. Counters only, never content or a time of day. A call without a
  token report counts as `unmeteredCalls`; a failed or aborted call as `failedCalls`. CLI agents
  report no tokens. Rows per person stay thirteen months; an hourly timer
  (`aiUsageRetention.server.ts`, started in `entry.server.tsx`) rolls older ones up into
  `ai_usage_rollup` (month totals for the institution and per team, no person) and deletes them
  (BESLUIT-2026-11-11-6).

- **Prices (usage dashboard, PR B).** Each catalog model has a list price per million tokens in
  `config/models.json` (`price`: currency, input, output, cacheRead, cacheWrite, `checked`,
  `source`), turned into euros with `exchangeRate`; `parseModelsConfig` refuses a price without a
  date or source and a dollar price without a rate. An admin can set an own price per model on
  the models tab (`modelPriceAdmin.server.ts`, `instance_settings` key `modelPrices`, logged as
  `modelPriceChanged`); it wins (`effectivePrice` in `models.ts`). `meterCall` prices each call
  when it is counted (`callCost`, `ai_usage.costMicros`, a snapshot); a local model costs 0, a
  model without a price adds to `unpricedCalls`. The skill `/model-prices` keeps the list
  prices and the rate current, from the providers' own pages.

- **Usage page (PR C).** `/usage` is one page for every role; `usageDashboard.server.ts`
  decides the circles (BESLUIT-2026-11-11-1) and leaves out of the loader data what a viewer
  may not see. Everyone: own calls per week, tool and model. A team lead:
  each led team's totals (`teamAiUsage` returns `null` for anyone else), never per person or
  money, and no split per tool or model below `MIN_TEAM_BREAKDOWN` (3) active members. An
  admin: everyone, per person, team, provider, model and tool, with costs and the unpriced
  calls. The owner: the month forecast and the cache savings at today's prices. The sums come
  from `aiUsageReports.server.ts` (grouped in SQL, capped at 500 rows); the arithmetic
  (months, weeks, forecast, savings) is pure in `app/lib/usage/summary.ts`. Help topic `usage`
  ("Wat we meten"). Beheer → *Feedback en pilot* keeps feedback and the pilot only.
- **Referral guide (P39.4).** Which counter of the institution helps with which kind of question
  (study delay, mental health, disability, unwanted behaviour, money): admin data without AI, one
  JSON value in `instance_settings` (`referralGuide.server.ts`), validated by `app/lib/referrals/guide.ts`
  (Zod; a link is `https://` or `mailto:` only; `parseReferralGuide` drops a broken entry). The
  admin fills it in at the bottom of Beheer → *Organisatie*; a teacher reads it in the help topic
  `slb` (`TOPICS_WITH_REFERRAL_GUIDE`) and under the result of a tool with
  `Tool.showsReferralGuide` (*Een gesprek voorbereiden*). No prompt sees it: the model never names
  a counter.
- **Monthly AI limits (PR D, BESLUIT-2026-11-11-8).** The owner sets a monthly budget for the
  institution, an admin a monthly limit in euros per team and per teacher, stored as one JSON
  value in `instance_settings` (`aiLimits.server.ts` repository; `parseAiLimits` drops a broken
  entry, never the set). `applicableLimit` (`app/lib/usage/limits.ts`, pure) picks the limit
  that binds: a teacher's own limit replaces their teams' limits, the budget always counts, the
  highest share wins; from 80% `warn`, at 100% `stop`. `aiLimitFor` (`app/server/aiLimits.server.ts`)
  feeds it this month's spend (`monthSpend`) and returns `null` for an admin. The stream and
  `quotaGate` refuse at `stop`, after the quiet daily brake on output tokens (`checkQuota`; the
  number of calls is not limited, and nobody sees the brake on a page). A teacher
  sees only a share, never euros: on *Gebruik* and above a tool's workspace (`LimitNotice`).
  Changes go through the `/usage` action (`setLimitFromForm`: budget owner-only, never a limit
  on an admin) and the audit log (`aiLimitChanged`).

This matters for the vision: institutions in different countries can run LimeOnIt on
**their** chosen engine and infrastructure (local-first included).

### Speech

- **Read aloud (TTS)** is browser-only: `ReadAloudButton` uses `speechSynthesis` with a
  device-local voice (`localService`); an online voice would send the text away, so with no
  local voice for the language the button is not shown (`app/lib/speech/readAloud.ts`).
- **Dictation (STT)** goes through the server: `DictateButton` records 16 kHz mono WAV in the
  browser (`app/lib/speech/recorder.ts`, `wav.ts`), posts it to `/api/transcribe`, and
  `speechToText.server.ts` forwards it to the OpenAI-compatible `/audio/transcriptions` of the
  provider named in `speechToText` in `config/models.json` (by default `whisper`, address in
  `WHISPER_BASE_URL`): whisper.cpp in Docker (`--profile speech`), on the machine, or OpenAI.
  No address → `dictationEnabled()` is false and no microphone shows. Nothing is stored;
  never the browser's Web Speech API (it sends audio to Google). The `Permissions-Policy`
  allows the microphone for `self` only.

---

## Feature modules

Bigger features keep the same shape: a pure domain module, a thin route, one server seam.

- **Feedback layer (P15).** Skip link, route announcer and focus-to-main live in `AppShell`.
  Action feedback goes through the toast system (`app/components/Toast.tsx`): a route calls
  `useFormToast(actionData, { result, pending? })` once; admin tables autosave through
  `AutoSaveForm` (fetcher + `useActionToast`, revert on error). Transient confirmations on a wired
  route carry no `role="status"`/`aria-live` of their own, so only the toast announces.
  **Across a redirect (P16):** an action that redirects returns `redirectWithFlash(url, key)`
  (`app/server/flash.server.ts`; `createUserSession` and `logout` take an optional key). The key
  (`FLASH_KEYS` in `app/lib/flash.ts`, text in `toast.flash`) rides a signed one-minute `__flash`
  cookie; the root loader reads and clears it, and `useFlashToast` shows it once per flash id.
- **Lists and links: one fixed pattern** (plan "eenvoudiger beheer en navigatie", steps 3 and 6;
  `app/components/connections/`). *Nieuwe …* is `NewDialog`: a button above the list that opens
  a dialog with only the name and what else is needed (course, programme, team, faculty).
  *… toevoegen* is `AddDialog`: search and ticks, several at once, with own fields under the
  list (a role, a year and period). `ConnectionList` is the list: heading with the add button,
  rows with their own controls and *Weghalen*, which always asks first (`ConfirmDialog`) and
  says the thing itself stays; `ordered` makes it an `ol` (a learning line). *Verwijderen*
  sits at the bottom of the page in a red `ConfirmDialog`. Screens on it: the programme
  (courses, teams), the team (members, programmes), the learning line, Organisatie and the
  course's colleagues and teams.
- **Announcements** (`app/lib/announcements.ts`, `announcements.server.ts`). The admin posts a
  banner on `/admin/announcements` for everyone, one team or one person, as `info` or `warning`,
  with an optional last day (`endsOn`, Europe/Amsterdam, inclusive) and an optional
  `remindAfterDays` (1-30) after which a closed banner comes back. The root loader brings the
  user's banners (`announcementsFor`, scoped to the user in the WHERE clause, warnings first, at
  most 5); `AnnouncementBanner` renders them in `AppShell` as a named region before `<main>`, not
  a live region, with the level in words. Closing posts JSON to `/api/announcements/dismiss`
  (Zod), which stores a dismissal only for an announcement the user can see; focus moves to
  `<main>`. A deleted team or account takes its announcements along.
- **Document upload** (`app/lib/documents/extract.ts`). `fileToText` lazily loads `unpdf` (PDF) and
  `mammoth` (DOCX) and extracts text in the browser into a `kind: "document"` field (300k chars,
  checked by `fieldCapError`). No server endpoint; fixtures in `tests/fixtures/generate.mjs`.
- **Document viewer (P24.0c)** (`app/components/documents/DocumentViewer.tsx`). Shows the original
  next to the text that goes to the AI. PDF pages via pdf.js, DOCX via mammoth HTML turned into an
  allow-listed `SafeNode` tree (`docxHtml.ts`); `locate.ts` finds quotes for "Toon in document".
  The original is never uploaded or stored.
- **Anonymise before sending (P24.0b)** (`app/components/privacy/`, `app/lib/privacy/redact.ts`).
  A field with `redact: true` is anonymised in the browser (the live preview below, PR 3); names,
  e-mail, phone, postcode, IBAN and student numbers become codes. Not removing too much (BESLUIT-2026-11-17-3):
  a full name goes in any case; a lone part of it only with a capital, and when it is an ordinary
  word (`app/lib/privacy/pack/commonWords.ts`) only mid-sentence; researchers on the keep list
  (`pack/keep.ts`, "Bloom") never alone. The student number format is learnt from the number the
  teacher typed (`pack/studentNumber.ts`), else any run of 6–8 digits. The engine stays neutral:
  the lists come in through `redactOptions()` (`app/lib/privacy/pack/`). The leak set
  (`evals/privacy-leakset/`, `npm run eval:leakset`) measures it without a model: an HTML report
  with the wrongly replaced words on top. The code → name table lives only in component
  memory; `restoreNames` restores them for the teacher, `generations` keeps the coded version.
- **The anonymiseerpoort on the server (BESLUIT-2026-11-17-5)** (`app/server/privacyGate.server.ts`,
  pure core `app/lib/privacy/gate.ts`). The only door to a model or Jev: `gatedStream`
  (`/api/stream`), `gatedGenerate` (`callPortfolioModel`) and `gatedDecisions` (every Jev call);
  `tests/architecture.test.ts` fails when anything else imports `providerForModel` or
  `postDecisions`. It runs the same engine with the names the server knows
  (`listKnownPeople`: the teacher → `[DOCENT]`, team-mates and everyone on their courses →
  `[COLLEGA-n]`) plus the patterns, and never reuses a code the browser already put in the text.
  Modes: without a `privacy` approval in the request it only **counts** (log line
  `privacy-gate`: counts per kind, never a word); with one (steps 3 and 4 send it) it replaces
  what the teacher saw, sends nothing while anything is left they did not see (`event: privacy`
  with the words), adds one sentence about codes (`pack/codeNote.ts`) and restores the names in
  the answer (as written when every occurrence was spelt the same, else the full name), a
  stream chunk by chunk (`restoreStream` holds only an open `[`). The code table
  lives for one call. Evals: `npm run eval -- --privacy-gate` and `npm run eval:coach --
  --privacy-gate` send the generation through the same gate.
- **The live preview (anonymiseerpoort PR 3, BESLUIT-2026-11-17-6)** (`app/lib/privacy/live.ts`,
  `app/lib/hooks/usePrivacy.ts`, `app/components/privacy/PrivacyPreview.tsx`). Every tool that
  streams (`GeneratorView`, `StageStepper`, `ChatView`) shows "Dit gaat naar de AI" under its
  form: the text fields (`privacyFields`) run through the same engine and the same known names
  (`privacyPageFor`, in the tool and rehearsal loaders) after each pause in typing. Two layers in
  one function, `prepareSend`: what the teacher names (student, number, company, supervisors,
  "Ook vervangen") is replaced in the browser and its code table stays in component memory;
  known names and patterns go as typed with `privacy.approved`, so the gate replaces and restores
  them and `generations` keeps the real names. A `redact: true` field is replaced entirely in the
  browser (the original never leaves it); the separate `RedactReview` step is gone. The conversation and earlier steps are
  coded the same way and their known names approved. `privacy.keep` carries the words the teacher
  clicked off; a known name clicked off goes on the never-list (`privacy_keep_words`,
  `keepWords.server.ts`, `/api/privacy/keep`; words only, no digit or `@`), which the gate also
  reads itself. `studentNumberExample` is only the shape (`s0000000`). When the gate still sends
  nothing (`event: privacy`), `streamPost` calls `onPrivacy` and the page shows `PrivacyAskCard`
  (per word Replace or Do not replace, then Send), which sends again with the answer.
- **The institution's never-words and the gate's counters (anonymiseerpoort PR 5,
  BESLUIT-2026-11-17-8).** `/admin/privacy` (`sharedKeepWords.server.ts`) lists the words on
  teachers' never-lists with how many teachers chose each, never who, leaving out a user's full
  name and what `pack/keep.ts` already keeps; one click puts a word on
  `privacy_shared_keep_words`. The gate (`policyFor`, every mode) and the live preview
  (`PrivacyPage.shared` → `LiveChoices.shared`, passed to the engine like the pack's keep list)
  never replace those words. Every gated call adds to `privacy_gate_counts` (per UTC day: per
  kind, plus `call` and `stopped`; counts only, kept 60 days, `gateCounts.server.ts`); the Beheer
  overview shows the last 7 days against the 7 before in `HealthPanel` (`GateCounts`), with a
  warning when a kind jumps (`isSpike`, `app/lib/privacy/gateHealth.ts`); the status line under
  the admin menu says so on every admin page (`healthAlerts`, `app/lib/health.ts`).
- **The overview before sending (anonymiseerpoort step 4, BESLUIT-2026-11-17-9)**
  (`app/lib/privacy/overview.ts`, `app/lib/hooks/useSendRound.ts`,
  `app/components/privacy/SendRound.tsx`). Screens without a typing moment (Bewijs in één keer,
  the review team, the course import, the course evaluation) hold their form back: `start` opens
  "Kijk na wat er naar de AI gaat" (`overviewWords`: every replacement grouped per word, with
  count and parts, Niet vervangen / Ook vervangen) and only `send` posts it, with `prepareOverview`'s
  values and `privacy` approval. A part the server already holds (`held`: the course, via
  `textOf`, ids left out) is shown but not sent; an added word found there goes as
  `privacy.replace`. On the server the action runs as one round (`withPrivacyRound` in
  `privacyGate.server.ts`, an `AsyncLocalStorage`): every gated call in it uses that approval
  (no valid approval = nothing unseen goes); once one call is refused, the rest send nothing and
  add their words, and the action answers `privacyReview`, which the page shows as
  `PrivacyAskCard` and sends again. A refused `callPortfolioModel` call is not metered.
- **Figures from the document** (`app/lib/documents/figures.ts`,
  `app/components/documents/DocumentFigurePicker.tsx`). An image field with `imagesFrom: "<document
  field>"` offers the figures of the files uploaded there: Word images the model can read (icons
  dropped, EMF/WMF counted as skipped) and each figure-sized PDF image cut out of its rendered page
  (tiles merge; an image on the same spot of 3+ pages or covering a text page is skipped). A
  thumbnail enlarges in a dialog. Nothing is ticked by default: anonymisation covers text only.
- **Assessment models** at `/assessment-models` (`app/lib/assessment-models/`,
  `assessmentModels.server.ts`). A model is a framework (required) plus an optional scale for some
  document types. A tool opts in with data: `Tool.assessmentModels.byField` (the select that
  chooses) and `InputField.prefillFromAssessmentModel` on the fields it fills. The teacher's own
  model for the chosen type fills in by itself (`useAssessmentModel`), a starter only when picked,
  and text the teacher typed is never overwritten. An empty scale means feedback only
  (`stage-assessment@v3`). Starters are files in `starters/`; a rubric can be taken over. A tool
  offers only the models for one of its document types, or for none (`modelsForTool`, P39.3), so
  *Feedback op reflectie of POP* (`reflection-feedback`, document types `reflection` and
  `development-plan`, Korthagen's ALACT as the one starter, with its source) never offers a thesis
  rubric. That tool has no scale field and the `no-judgement` guard: feedforward only, not kept.
- **BDB/BKE workplace (P25)** at `/portfolio`. Pure domain in `app/lib/portfolio/` (`schema` with
  `LIMITS`, immutable `edit`, `progress`, `intents.ts` → `applyIntent`, Zod per intent); routes stay
  thin via `app/server/portfolio.server.ts`; storage is one JSON graph per dossier in
  `portfolio_dossiers`. Only the teacher sets a criterion status. The coach (`coach.ts`,
  `portfolioCoach.server.ts`) drops quotes that are not verbatim in the chapter and advice that
  cites a source not in the teacher's references. `toolHints.ts` suggests at most two available
  tools per step.
  One coach button, "Laat de coach meelezen" (intent `read`, `readOutcome`): the review
  (`portfolio-coach@v1`, only on a confirmed framework) and the proofreading run side by side; a
  half that fails is reported (`missed`) and the other half is kept. Proofreading
  (`portfolio-proofread@v1`, `proofread.ts`): proposals for language and form only, each a span that `locateQuote` finds literally in the saved
  chapter (else dropped), stored per outcome in `proofreads`. "Overnemen" (`takeProofread`) replaces
  exactly that span; "Negeren" (`skipProofread`) drops the proposal. Needs no confirmed framework, so
  before confirmation the button reads only the language.
  "Beoordeel het hele dossier" in step 5 (`reviewAll`, `reviewDossier`) runs the same coach over
  every chapter with text, in parallel, and keeps the reviews that worked.
  Framework extraction (P25.4, intent `extract` on the framework page): the teacher pastes the
  form or picks one or more PDF/DOCX files (`fileToText`, in the browser); `portfolio-framework@v2`
  returns JSON and `extract.ts` clips it to `LIMITS`, marks a criterion that is not verbatim in the
  form as `unverified` ("Controleer dit"; saving the criterion clears it) and refuses to replace a
  framework that work depends on (`frameworkInUse`). The proposal is stored unconfirmed. The model
  call is shared with the coach in `portfolioAi.server.ts`.
  Per outcome @v2 also reads the chapter outline the form prescribes (`Outcome.outline`: sections
  with what each asks and the criteria it covers, named by number in the model's list and mapped
  to ids in code) and the sources the form names (`Outcome.literature`). No outline when the form
  gives none; a section name not verbatim in the form is `unverified`, a source not in the form is
  dropped. The chapter tab shows both above the editor (`ChapterOutline`). Removing a criterion
  takes it out of the sections; the schema refuses a section that covers another outcome's
  criterion. Eval: `npm run eval:framework` (deterministic, `evals/portfolio-framework/`).
  The start wizard (`/portfolio/:id/start?step=`, `start.ts`): a new dossier goes straight to it;
  four steps (track, framework, anchors, planning), each skippable. An anchor (`anchors.ts`,
  `DossierData.anchors`) says per learning outcome which module, lesson or test of the teacher's
  own courses it is about, a short description, or both; `deadline` is the hand-in date. Saving
  anchors (`dossierAnchors.server.ts`) checks each course with `getCourse` and takes a module or
  test into the dossier once as a course snapshot, linked only to criteria that `courseHint`
  matches. A tool opened for that outcome gets `?course=&item=` (`anchorToolQuery`), so the
  existing `prefillFromCourse` sources fill it in; no tool knows about anchors.
  Guided writing per section (BDB/BKE plan, step 6; `guided.ts`, `portfolioGuided.server.ts`):
  the chapter tab lists `writingSections(outcome)`, the form's outline or one section per
  criterion, in `GuidedWriting` inside the chapter's own form, so every button also posts the
  chapter text and the answers (`answer:<sectionId>`). `guideQuestions:<sectionId>` asks
  `portfolio-questions@v2` for two to four questions (JSON; the code keeps 2–4 distinct ones and
  drops one citing an unknown source); `DossierData.guided` keeps questions and answers per outcome
  and section, and saving the chapter saves the answers too. In draft mode `guideDraft:<sectionId>`
  sends the questions with the answers and the section's linked evidence to `portfolio-draft@v3`
  and appends the text under the section's title (`appendSection`); the code refuses a paragraph
  that cites an unknown source (one retry). It replaced the per-criterion paragraph of @v1. Eval:
  `npm run eval:guided` (deterministic, `evals/portfolio-guided/`).
  The whole chapter on one screen: `guideQuestionsAll` asks the questions of every section that
  has none (`askAllQuestions`, four at a time; one call per section, the same prompt), so the
  teacher answers them all at once. `guideDraftAll` (`draftChapter`) drafts every section with
  material not yet drafted, one call per section, in the outline's order, each with the chapter
  so far, so the quality is that of drafting them one by one. `GuidedSection.draftedAt` marks a
  drafted section (new questions clear it); a failed section is counted and keeps its own button.
  The whole dossier on one screen (the dossier's Write tab, `DossierGrill`,
  `portfolioGrillDossier.server.ts`): `grillDossier` is Grill me (`grillOutcomes`) over every
  outcome at once, four parts at a time over all chapters; `draftDossier` runs `draftChapter` for
  a few chapters at a time and takes each chapter's text, parts and log lines over. Both work on
  the same `DossierData.guided` as the chapter tab, so the buttons mix in any order; a follow-up
  never repeats an earlier question. Fields are `answer:<outcomeId>:<sectionId>`. A part holds
  `GUIDED_LIMITS.total` (10) questions: a first round of four and three rounds of two follow-ups.
  What the anchor's course already says (`courseFacts.ts`, pure, no AI): `anchorFacts` reads the
  module's details and schedule and the anchored lesson (goal, discipline, outcomes) or test (form,
  weight, pass mark, resit, parts). `anchorCourseFacts` looks the course up with `getCourse`, so a
  course the teacher may no longer edit gives nothing. The chapter tab shows the facts
  (`CourseFacts`, read only: a fact is changed in the course), and both guided-writing calls send
  them as `<course>` (`factsBlock`): the questions prompt (@v2) does not ask for them again, the
  draft prompt (@v3) uses them literally without an open spot. Facts alone are enough material
  for a paragraph.
  Evidence in one go (`/portfolio/:id/evidence`; `batch.ts`, `portfolioBatch.server.ts`): the
  teacher chooses many files or a folder (PDF, Word, text); the browser reads them and runs the
  name check per file (`checkNames`: the student names the teacher lists plus the patterns of
  `privacy/redact.ts`), so only text with codes leaves it. `proposeEvidence` sends each file with
  the keyed framework (`U1`, `U1.C2`, `U1.R1`) to `portfolio-evidence-sort@v1`, four at a time, and
  stores nothing; `parseSortAnswer` keeps only keys of the chosen outcome and sets `check`
  ("Controleren") on doubt, a correction, no criteria or no text. The list (`BatchEvidenceList`)
  starts with nothing ticked; `addEvidenceBatch` adds the ticked items with their criteria and
  required-evidence line in one save, or refuses the whole batch. Sorting is not in `aiLog`: it
  writes no text. Eval: `npm run eval:evidence` (deterministic, `evals/portfolio-evidence/`).
  Quotes from feedback (`/portfolio/:id/quotes`; `quotes.ts`, `portfolioQuotes.server.ts`,
  BESLUIT-2026-11-18-3): for an evidence item of kind `feedback` the candidate records who gave it
  (`EvidenceItem.feedback`: name, role from `FEEDBACK_ROLES`, date). `proposeQuotes` sends the
  keyed framework and the feedback with only the role to `portfolio-quotes@v1`, in one
  `withPrivacyRound` with the overview before sending (the feedback is held by the server; the
  giver's typed name is added to "Ook vervangen"), and stores nothing. `parseQuotesAnswer` keeps a
  quote only under a known criterion and only when `verbatimSpan` finds it in the feedback word for
  word (spacing, case and quote marks aside, no elision, at least three words), stored in the
  feedback's own words. `chooseQuotes` checks the same again and links the item to the quotes'
  criteria. A quote stays only while its text and criterion stay on the item (`standingQuotes`,
  applied in `updateEvidence`). `criteriaMaterial` lays the chosen quotes before the coach, the
  questions and the draft as `<quote hoort bij="K2" van="werkplekbegeleider, 12 november 2026">`:
  role and date, never the name. Eval: `npm run eval:quotes` (deterministic,
  `evals/portfolio-quotes/`).
  The day plan (`plan.ts`, step 7): `remainingWork` turns the open milestones of `dossierRoute`
  into minutes with fixed rates (`PLAN_MINUTES`, shown to the teacher), `dayPlan` lays them over
  working days (Monday to Friday, `hoursPerDay` or 8) from today and compares that with the
  working days before `deadline`. Missing required evidence from others is listed to ask for
  today. Pure and advisory: no AI, no gate. Shown on the overview and the planning step (`DayPlan`).
  Finishing (P29). "Klaar om in te leveren?" in step 5 (`readiness.ts`, `readinessCheck`): one list
  of advisory points from the confirmed framework only, each with a "Los op" target; four points
  are ticked by the teacher (`tickReadiness`). It blocks only one thing: while an open spot is left (`openSpots.ts`: `[aanvullen: …]`, TODO, an empty chapter, evidence without text) the export gives a draft version, marked CONCEPT on every page, never the final one (BESLUIT-2026-11-07-4; otherwise advice, BESLUIT-2026-11-05-9).
  Export: `dossierDoc` (`export.ts`) is the one in-between model; the Word writer and the print
  page (`/portfolio/:id/print`, PDF through the browser) both read it. `dossierExport`
  (`portfolioExport.server.ts`) reads `?lu=` (one outcome via `dossierPart`, handed in on its
  own), `?draft=1` and `?ai=1`, and applies the open-spot rule to what is exported.
  Back from Word (`wordImport.ts`): the browser reads an edited export (`docxToSafeNodes`),
  `readBack` finds each chapter under the Heading 1 the export wrote and compares it with
  `sameChapter` (heading levels and table rules ignored). The teacher ticks what to take over; the
  `importChapters` intent writes only that. Appendices are never read back.
  The rehearsal assessment (`/portfolio/:id/rehearsal`, `portfolio-rehearsal@v2`) is a chat with a
  played committee of two assessors. It is one registry entry in `WORKPLACE_TOOLS`, outside the
  catalogue (`hiddenFromCatalogue`), governed by the workplace feature instead of tool
  availability. With `contextFrom: "dossier"` the stream takes a `dossierId`, loads the caller's own
  dossier and builds the prompt itself (`dossierPromptValues`: chapters, criteria with short keys,
  evidence titles only); the body only chooses the length and the outcomes. The conversation is not
  saved (`storesConversation: false`). On "Rond af" the model answers with JSON;
  `parseRehearsalFeedback` keeps a quote only when the teacher typed it, drops unknown keys and
  sources, and has no field for a grade. "Bewaar in je dossier" re-checks it on the server and keeps
  only the feedback as evidence `kind: "feedback"` plus an `aiLog` line `rehearsal`
  (BESLUIT-2026-11-05-10). Measurement: `npm run eval:rehearsal`.
- **Courses and alignment (P20)** at `/courses`. Pure domain in `app/lib/courses/`: `types` (with
  `HOURS_PER_EC = 28`), `bloom`, `schema` (`CourseDataSchema`, `COURSE_LIMITS`, not strict),
  immutable `edit`, `alignment` (`coverageMatrix`, `checkAlignment`: seven advisory finding codes,
  identified by code, outcome and item), `intents.ts` → `applyCourseIntent`, and `links.ts` (link
  targets and links per generation). Routes stay thin via `app/server/courses.server.ts`; storage is
  `courses` (one JSON graph) and `course_links` (generation ↔ course, optional activity or
  assessment). Tools take part through data only: a field with `prefillFromCourse` gets the
  course's outcomes (`coursePrefillValues`, `useSandbox.selectCourse`), and `CoursePicker` sits at
  the top of the form. Opened from a lesson or test (`?item=`), `learningOutcomes` gives only that
  item's own outcomes, `itemTitle` its title and `earlierLessons` the (at most five) lessons in the
  weeks before it; the tool loader sends each course's items for this. The optional
  `CourseData.schedule` (weeks, sessions per week, `sessionMinutes`, group size, delivery mode)
  feeds `sessionMinutes`, `groupSize` and `deliveryMode`; optional `disciplines` (name, teacher,
  `hoursPerWeek`) with `Activity.disciplineId` turn `sessionMinutes` into that discipline's hours
  in the lesson's week over its lessons that week (rounded to 5, capped at a session). An activity has an optional
  `goal` (one sentence, `COURSE_LIMITS.goal`): what the student can do after that lesson;
  `lessonGoal` fills it in (without a goal: as `learningOutcomes`). With a discipline,
  `itemTitle` reads "Webtech: <title>" and `earlierLessons` lists only that discipline's lessons.
  `/api/stream` takes an optional `courseId` and links the saved generation;
  "Mijn werk" links and unlinks afterwards; the course page lists "Gekoppeld werk".
- **Improvements for the next run (P33.1).** `CourseData.improvements` (optional, capped at 30):
  a point with a text, a place (the whole course, or an outcome, lesson or test by id), `open` or
  `done`, its source (`teacher`, or `evaluation` from P33.2) and the run it comes from. Advice
  only: it never changes the course. The pure intents live in `app/lib/courses/improvements.ts`,
  the action in `app/server/courseImprovements.server.ts` (an editor may: it is content). A place
  whose item was removed reads as the whole course (`improvementPlace`); `forNewRun` takes the
  open points along to a copy and leaves the finished ones.
- **Course evaluation (P33.2).** `course-evaluation@v1` turns an anonymised student survey into
  themes, problems on their place and three to five improvements. The survey, the respondents
  (counted in code), the course outline with ids and any `test-analysis` work linked to one of the
  course's tests travel in the user message as tagged data (`buildEvaluationMessage`,
  `app/lib/courses/evaluation.ts`); the system prompt has no placeholders. `parseEvaluation` drops
  quotes that are not literally in the survey, themes from one student and malformed items, caps
  counts at the respondents and puts unknown places on the whole course. The `evaluate-course`
  intent (`app/server/courseEvaluation.server.ts`) calls the teacher's chosen model with the quota
  gate and one retry, and saves nothing. Eval: `npm run eval:evaluation`.
- **Notes on the test analysis (P35.2).** `Assessment.analysisNote` is the teacher's own text on
  the linked test analysis; the test dossier shows it under *Toelichting van de docent*, and
  *Nog te doen* asks for it once an analysis is linked. Its page
  (`/courses/:id/assessments/:assessmentId/note`, `app/server/dossierNote.server.ts`) saves it as
  course content (members too). On request `assessment-dossier-notes@v1` writes a concept from the
  caller's own linked analysis only (`buildDossierNoteMessage`, `app/lib/courses/dossierNote.ts`),
  with one or two reflection questions; `parseDossierNote` drops every sentence with a number that
  is not in the numbers, the pass mark or the test info (the earlier AI explanation does not
  count) or about a question that is not in the analysis table. The concept is never saved: the
  teacher takes it over and rewrites it. Eval: `npm run eval:dossier-note`.
- **Course progress.** `courseProgress(data, findings)` (`app/lib/courses/progress.ts`) is pure
  and advisory like the checks: six backwards-design steps (details, outcomes, assessments,
  lessons, weeks, check), each with its tab, what is done of it and the next open step. The
  course page shows it on the Overview tab and the course list per course. The presentation is
  the domain-neutral `ProgressPanel` (`app/components/progress/`): a bar, the next step with how
  and a button, and every step as a link to go deeper; another domain passes its own steps.
  The BDB/BKE dossier does (`dossierRoute`, `app/lib/portfolio/route.ts`): the framework, each
  learning outcome on its own, then finishing (no blocking point in `readinessCheck`). An outcome
  has four milestones (`outcomeRoute`: evidence, chapter, review, shown); the review counts a
  coach verdict *shown* or the teacher's own mark, so the coach is never required, and only the
  teacher's mark completes an outcome. `DossierProgress` shows it on the overview, with each
  milestone a jump to the part of the outcome page that does it. Like a course, the dossier and
  each outcome are split into tabs in the URL (`app/lib/portfolio/tabs.ts`, the shared `TabNav`):
  the dossier has Overview, Write and Finish, an outcome its Worksheet and Evidence. The worksheet
  holds the chapter and, beside it, `AssessorRail`: every criterion as an assessor follows it
  (`criterionThreads`, `app/lib/portfolio/thread.ts`, pure and advisory: is there evidence, is it
  in the text by the outline's headings or the coach's quote, what did the coach find), the coach's
  advice under it and the teacher's own tick, which saves itself (`setStatus`). The chapter saves
  itself too (`useChapterAutosave`): a moment after typing stops and when focus leaves the form,
  it posts the whole form as `writeChapter` through a fetcher, one save at a time, so the page
  never reloads under the cursor; text the server wrote replaces the field only when nothing typed
  is still unsaved. Old links to the
  chapter or review tab open the worksheet. Links into a tab (`dossierHref`, `outcomeHref`) carry
  `?tab=` and an anchor.
  The form's required evidence is a checklist on the Evidence tab (`requirementChecklist`,
  `app/lib/portfolio/requirements.ts`): an item counts for a line when the teacher ticked it
  (`EvidenceItem.requirements`, intent `linkRequirement`), or else as a guess from its kind, which
  the teacher confirms; tool-made feedback is never a guess. The evidence milestone and the
  readiness check count the same lines. No migration (the dossier is JSON).
- **Course wizard (step 1).** An empty course (`isEmptyCourse`) opens on "Hoe wil je beginnen?":
  design in broad outline, a document (the import) or empty. Designing posts `design-outcomes`:
  `app/lib/courses/design.ts` reads the brief (description, EC, weeks), builds the message (name,
  study load, weeks, disciplines, the owner's context profile via `formatProfile`, and the number of
  outcomes `outcomeRange` sets from the EC or weeks, so the model does not decide that) and checks the
  answer of `course-design-outcomes@v1` into an `ImportProposal` with `source: "design"` (at most
  eight outcomes, four criteria each, no duplicates, unknown Bloom dropped).
  `app/server/courseDesign.server.ts` keeps the brief in the course where it was empty, calls the
  model once more on a broken answer, and stores no outcome: the teacher reviews them in the same
  `ProposalForm` as an import and `import-apply` adds what is ticked. The feature `courseDesign`
  switches it off (the action is then a 404). Evals: `npm run eval:design`.
- **Course wizard (step 2).** A course with outcomes and no tests (`canDesignAssessments`) shows
  "Volgende stap: het toetsprogramma" on the overview (`CourseDesignAssessments`), posting
  `design-assessments` with the school's assessment forms (optional). `designAssessments.ts` numbers
  the course's own outcomes (with Bloom and criteria) for `course-design-assessments@v1` and checks
  the answer into an `ImportProposal` over those outcomes (`existing: true`, sent as hidden fields):
  coverage only to outcomes that exist, a week inside the course, no weight on a formative test, at
  most eight tests, the form in `details.form`. Weights are never corrected: `weightsOff` and
  `uncovered` (outcomes in no summative test) are shown above the tests, and the weight field reads
  "Weging (voorstel van de AI)". Same server path as step 1 (`propose` in `courseDesign.server.ts`:
  feature, quota, one retry, nothing stored); `import-apply` adds what is ticked. Evals:
  `npm run eval:design-assessments`. **Ask again with a remark:** once there is a proposal, the
  step 2 form also sends `remark` and `previous` (the proposal in the answer's shape,
  `previousProposal`); `parseAssessmentsBrief` checks both again (500 characters, at most eight
  tests, only with a remark) and `course-design-assessments@v2` gets them as `<previousProposal>`
  and `<remark>` data: follow the remark within the rules, keep the rest. **Bloom per coverage:**
  the review form (`ProposalForm`, also for an import) has a level per covered outcome
  (`<test>.bloom.<outcome>`, the outcome's own level first); `parseImportSelection` reads it into
  `outcomeBlooms` and `applyImport` writes it into `coverage[].bloom`, so `bloom-below-outcome`
  can speak from the first save.
- **Course wizard (step 3).** A course with outcomes and tests and no lessons (`canDesignLessons`)
  shows "Volgende stap: de lessenreeks" on the overview (`CourseDesignLessons`), posting
  `design-lessons` with the teacher's wishes and, while the schedule has none, the weeks and
  sessions per week (kept in the schedule where it was empty). `designLessons.ts` decides the
  lessons per week (`lessonsPerWeek`: the sessions, or per discipline its hours in sessions, capped
  at 60 lessons) and sends `course-design-lessons@v1` the numbered outcomes, the tests with kind,
  week and coverage, and the disciplines by name only. The answer becomes a `LessonsProposal` over
  the course's own outcome and discipline ids: a week inside the course, the same title twice in a
  week dropped, a goal cut to one sentence's length, sorted by week. `checkAlignment` on a preview
  names outcomes no lesson teaches (`untaught`) or first taught after their summative test
  (`late`); nothing is fixed. `LessonsProposalForm` groups the lessons by week, and
  `design-lessons-apply` adds the ticked ones through `edit.addActivity` (which refuses ids that
  are not the course's). All wizard intents live in `courseDesignIntent`
  (`courseDesign.server.ts`). Evals: `npm run eval:design-lessons`.
- **Methods of a lesson (design routes, BESLUIT-2026-11-30-1).** A fixed catalogue of fifty
  methods in five groups and the six learning strategies of the learner (`app/lib/methods/`, ids
  are English slugs; each method lists the strategies it uses, a first proposal). A lesson can
  hold `Activity.methods` (`LessonMethod`: catalogue id, minutes, note, strategies; the schema
  refuses an id outside the catalogue). On the plan tab each lesson shows its methods
  (`LessonMethods`) and, with the feature `lessonMethods` (on since its measurement was good,
  BESLUIT-2026-11-30-5), posts `propose-methods` with wishes and, while the schedule has
  none, the lesson length. `designMethods.ts` sends `lesson-methods@v1` only this lesson's goal,
  outcomes, their tests, earlier weeks' lessons and the catalogue, and checks the answer in code:
  catalogue ids only, strategies from the catalogue (the model can add only spaced and
  interleaving), a reason's source from a fixed list (`WHY_SOURCES`) and only when the lesson has
  it, and a reason that cites research, an author, a year or a link is dropped. `apply-methods`
  replaces the lesson's methods with the ticked ones; `add-method` and `remove-method`
  (`lessonMethods.ts`, no AI, no switch) let the teacher add a catalogue method or take one out.
  Server half: `lessonMethods.server.ts` (shares `propose` and `courseContext` with the wizard).
  Evals: `npm run eval:lesson-methods`.
- **Lesson mode, step L1 (regie).** A lesson with methods offers **Geef deze les**
  (`/courses/:id/lessons/:lessonId/teach`, same access as the course via `lessonModePage` in
  `lessonMode.server.ts`). The run is pure (`app/lib/lessonMode/run.ts`: one phase per method,
  a reducer for start, pause, tick, next, +minutes, notes, blank and end, `endsAt` and `overBy`)
  and lives only in the teacher's browser (`useLessonRun`, localStorage per course and lesson,
  checked with Zod on the way back in). The presenter screen (`.../screen`, outside the shell) is
  a second window that hears `screenOf(run)` over a `BroadcastChannel`: the phase, its clock and
  whether the screen is blank, never the notes. No AI, no database, no student data. Later steps
  (live methods, looking back) build on this run.
- **Lesson mode, step L2 (statements with colours).** Each phase can hold statements
  (`app/lib/lessonMode/live.ts`, part of the run as `run.live`): the teacher puts one on the
  presenter screen (`screenOf` adds its text, only while its phase runs) with the legend green,
  orange, red, and records one reading for the class per round (`first`, `again`). `adviceOf`
  suggests the next step (mixed: discuss and show again; mostly red: explain again; still red:
  come back to it later). Students are not connected; no answer of a student is kept.
- **Lesson mode, step L3 (looking back).** "Bewaar bij de les" posts `save-run` with `lookOf(run)`
  (`app/lib/lessonMode/look.ts`: minutes per phase, notes, read statements), re-parsed with
  `LessonLookSchema` in `lessonModeAction` and in the repository. Table `lesson_runs`
  (`schemaLessonRuns.server.ts`, migration 0042), repository `lessonRuns.server.ts`: scoped to
  the teacher who gave the lesson (only ticked notes are shared, below), removed by `deleteCourse` and
  `deleteUserCascade`. The teach loader returns the last run as `last`; `LastTime` shows its notes
  and `followUps` (statements still red, phases three or more minutes over). The presenter screen
  has its own loader without `last`.
- **Shared lesson notes (BESLUIT-2026-12-09-1).** `save-run` also takes `share` (note indices,
  Zod at the boundary), kept in `lesson_runs.shared_json` (migration 0047); `share-note` changes
  one note later (`setNoteShared`, owner-only). `colleagueNotes` is the one read of another
  teacher's run: only ticked notes, never the caller's own, scoped in the WHERE clause to the
  course's owner or `courseRoles`, joined with the author's name. The teach loader returns them as
  `colleagues` (`ColleagueNotes`); `last` carries `id` and `shared` for `NoteShare` in `LastTime`.
  Times, votes and red statements are never shared.
- **Live voting (BESLUIT-2026-12-08-1), part 1.** Anonymous students vote green/orange/red on the
  statement a teacher asks, on `/vote` (code entry) and `/vote/:code` (`routes/vote.tsx`, outside
  the shell, no session). Rooms live only in process memory, per institution
  (`app/server/voteRooms.server.ts`, `roomsOfTenant`): a 6-character code without look-alikes
  (`app/lib/vote/code.ts`), the teacher who owns it, the question asked now, and per voter a
  random id their tab made up with their choice; a new question forgets the votes, and a room
  nobody teaches from for three hours is gone. The teacher drives the room through
  `/api/votes` (`TeacherVoteSchema`: open, ask, stop, reveal, close; anyone else's room is a
  404). Students see the totals only after `reveal`. The ballot polls its loader every two
  seconds. Unknown codes count as guesses per client IP (only with `CLIENT_IP_HEADER`).
- **Live voting, part 2 (lesson mode).** `useLessonVote` (`components/lessonMode/useLiveVote.ts`)
  opens the room of a run with its first statement on the screen, asks the statement shown in the
  current phase as `<promptId>:<round>`, polls `/api/votes` every two seconds and closes the room
  when the lesson's statements go (keepalive). `open` answers with the ballot's URL and a QR
  (`uqr`, an SVG data URL). The presenter screen hears the vote on its own channel
  (`<runKey>:vote`, `ScreenVote.tsx`): QR, address, code and the number of votes, and the totals
  (`VoteResults`) only after reveal. `LiveVoteBox` shows the teacher the counts, reveal, "Neem over"
  (`readingOf` in `app/lib/vote/tally.ts`: 70% green reads green, 50% red reads red, else mixed)
  and a second round after a mixed or red first reading. The run itself is unchanged.
- **Lesson mode, a label per time given (BESLUIT-2026-12-08-1).** `?label=batch 1` on the teach and
  screen pages (`readLabel` in `app/lib/lessonMode/label.ts`: trimmed, capped at 40, empty is none).
  The label is part of the run (`run.label`, `runFromLesson(lesson, limit, label)`) and of its key
  (`runKey(course, lesson, label)`: localStorage, both channels and the voting room), so labels
  run side by side; no label keeps the old key. The route keys the page on the label, so another
  label starts afresh. `lookOf` keeps the label with the lesson (`LessonLookSchema.label`);
  `lessonRunLabels` offers the teacher's labels used before. `RunLabel` (ready stage) also lists
  the other labels of this lesson kept in this browser. No groups to manage.
- **Live voting, part 4: kept totals, per group.** `useLessonVote` dispatches `votes` (totals of
  the round asked, only on a change and never zero) into the run, so `Prompt.votes` (`first`,
  `again`; `VotesSchema` in `live.ts`) goes with `lookOf` into `LessonLookSchema` and the kept
  lesson. The teach loader reads `recentLessonRuns` (newest first, 100, owner-scoped) through
  `historyOf` (`app/lib/lessonMode/history.ts`): `last` is the last time with this label (none:
  without one), `others` the latest time of each other group (at most six), shown by
  `OtherGroups`. `KeptVotes` shows a statement's share that agreed and the number of votes, in
  `LastTime`, `OtherGroups` and `RunSummary`.
- **Live voting, part 5: own answers.** The colours stay the default; a statement can carry 2–6
  own answers (`Prompt.choices`, `readChoices` in `app/lib/vote/choices.ts`). The room asks them
  with the question and counts by place (`choiceKeys`: the colours, or `"0"`…`"5"`); a vote for
  an answer the question does not have is `invalid` (400). `answersOf` (`components/vote`) gives
  the ballot, results and teacher box the same answers: colours with their words, or own answers
  with a letter, never colour alone. Own answers keep their totals by place in `Prompt.tally`
  (kept in the look as `choices` + `tally`); advice, "Neem over" and a second round stay with the
  colours. `screenOf` adds `choices`, so the presenter screen lists them (`AnswerList`).
- **Course wizard, running on.** The steps follow each other without a stop on the overview. A
  design proposal (`ProposalForm` with `source: "design"`) posts `wizard=on` with `import-apply`;
  the server then answers with `next`, the intent of the next step (`nextDesignStep` in
  `app/lib/courses/wizard.ts`: tests after outcomes, lessons after tests), unless the feature
  `courseDesign` is off. `useDesignChain` posts that intent at once, with its own `aiCall` id, so
  the pending toast shows and leaving can still stop the call. Steps 2 and 3 have **Later** next to
  the apply button: the page drops the proposal (client state only) and focus goes to the step's
  heading; the step stays on the overview as before. A document import never runs on.
- **Courses, further (P26).** A test can carry questions (`Assessment.items`: label, outcome, Bloom,
  question type, points). With questions, `effectiveCoverage` derives coverage from them (lowest
  level per outcome) for the matrix, the findings and the role agents; three extra findings
  (`outcome-single-item`, `item-bloom-below-outcome`, `items-without-points`); `items.ts` gives the
  total row. `blueprintImport.ts` reads the blueprint table of a stage marked
  `ToolStage.courseExport = "assessment-items"` (data, no tool branch) and proposes an outcome per
  row only when certain; intent `import-blueprint` (owner- and link-checked). The OER import
  (`import.ts`, `course-import@v1`) is a proposal the teacher ticks. `evidence.ts`
  (`courseAsEvidence`) makes a deterministic Markdown snapshot; `courseEvidence.server.ts` adds it
  to an own dossier as `EvidenceItem.sourceCourse` and "Opnieuw ophalen" refreshes it. No migration.
- **Role agents (P21)** on the course page, section "Beoordeling". A hat is registry data in
  `app/lib/agents/` (`registry`, `validate`, `schema`, `input`, `filter`): `buildReviewMessage`
  puts the course under short keys (L1, A1, T1, with Bloom and pack tags), the P20 findings and the
  rejected advice in the message; `parseAgentReview` maps keys back and drops anything unknown,
  duplicated or rejected. Prompts `agent-assessment@v2` (also reads `<linkedWork>`) and
  `agent-design@v1`. `app/server/agentReview.server.ts` runs every hat that watches `"course"` on
  the teacher's chosen (allowed) model, one retry, and stores per hat in `agent_reviews` (findings
  with ids `f1…`, `courseUpdatedAt` for "verouderd"); `review_decisions` holds Akkoord / Niet
  akkoord with a reason. Intents `review` and `decide` behind the `roleAgents` feature. An admin
  switches each hat On or Off for the instance on `/admin/agents` (`instance_settings`
  `agentStand:<id>`, absent = on; `activeAgents` in the registry). A hat that is off is not run,
  not shown and not counted on Start; its stored reviews stay. No hat on = no panel. Below that, the
  teacher ticks which hats review (BESLUIT-2026-11-10-1): `agent_choices` per (user, hat), absent =
  the hat's `teacherDefault`; `chosenAgents` in the registry. The panel's boxes post with
  `agentsChosen=1`, so "none ticked" differs from "no boxes"; the choice is saved at the review and
  holds for all the teacher's courses. A hat the teacher switched off is run, shown and counted like
  an admin-off hat (not at all). Every hat has a `focus` line and its own section in the help topic
  `review-team` (`tests/help.test.ts`). Linked work
  (only when ticked): the caller's own `test-items` generations linked to the course, newest three,
  clipped. Pack tags (`LearningOutcome.packTags`) come from the pack of the course's own context
  profile and are checked at the editor intent (`packTags.ts`). Eval: `npm run eval:agents`.
- **The teacher's week (P22)** on Start. Derived, never stored, no planner and no AI
  (BESLUIT-2026-11-05-7). `app/lib/calendar/weeks.ts` does ISO-week arithmetic in UTC on whole
  days: `courseWeekDates` maps relative course weeks to Mondays, skipping the institution's break
  weeks (`instance_settings.breakWeeks`, one list, edited on `/admin/context`); "today" is the
  calendar day in `instance_settings.timeZone` (default Europe/Amsterdam). A course has an optional
  `startDate` (no migration). `app/lib/week/teacherWeek.ts` computes per running course *In de
  les*, *Voorbereiden* (no work linked to the item), *Nakijken* (assessments of the previous two
  weeks) and the open findings; `nextWeek` is the same call a week later, shown on Start from
  Friday to Sunday. `app/lib/calendar/ics.ts` writes the course as an RFC 5545 file (whole-week
  events, stable UID per item), served by `/courses/:id/calendar.ics` to the owner only.
- **The course as a workplace (P27.4).** `Tool.courseActions` (`outcome | activity | assessment`)
  says at which kind of course item a tool is a button; `FINDING_TOOLS` in
  `app/lib/registry/courseActions.ts` maps a finding code to the tool for "Los op met…" (checked at
  boot by `validateFindingTools`; the course engine knows nothing of tools). A hat finding gets the
  first tool for the kind of its `targetId`. `courseToolsFor(user)` (`courseTools.server.ts`) keeps
  only available tools. A button opens `/tools/<slug>?course=&item=`; the tool loader takes the item
  only from the own course, `useSandbox` drops it when another course is picked, and `/api/stream`
  links the result to that lesson or test (`itemId`). The course page shows "Per week"
  (`weekPlan`, pure); the week on Start (P22.3) shows one button per row: the preferred tool of
  its kind (`PREFERRED_TOOLS`), or the test analysis in *Nakijken* (`GRADE_TOOL`).

---

- **Organisation (BESLUIT-2026-11-12-2).** One environment (one database) is one institution;
  inside it, an optional layer of **divisions** sits between the institution and its programmes.
  The institution names that layer itself (faculty, academy, institute, college, location,
  department: `DIVISION_KINDS` in `app/lib/organisation/kinds.ts`, stored as the instance setting
  `divisionKind`); the app shows the chosen word, or "Onderdeel" until one is chosen. A programme
  sits under at most one division (`programmes.division_id`). `organisation.server.ts` holds the
  admin-only writes; a division is deleted only while it is empty. Beheer → Organisatie
  (`/admin/organisation`) names the layer and manages the divisions (*Nieuwe faculteit*, delete
  after a confirm); a programme is placed in its own Gegevens tab, which Organisatie links to
  (plan step 6); the
  programmes themselves stay team-owned (BESLUIT-2026-11-10-3), by **one or more teams**
  (`programme_teams`, BESLUIT-2026-11-16-1): a member of any of them reads the programme, a lead
  of any of them manages it, and a course is in it while it is shared with one of its teams by
  someone still in that team. An admin links and unlinks teams on the team page
  (`programmeTeams.server.ts`); the last team is never unlinked, and deleting a team deletes only
  the programmes it had alone. A **learning line** keeps its own
  programme and may also hold for others (`learning_line_programmes`): linking takes managing both;
  a member of any linked programme reads it and sees only the courses shared with a team of a
  programme they read; only its own programme's lead or an admin manages it. The course page shows
  the course's place in each line it can read, with the course before and after (`linesOfCourse`).
  A **team** sits under its programmes (it owns them, with any other teams), under a division (`teams.division_id`, for a team
  without a programme, such as an exam board) or under nothing (the whole institution); a division
  with a team under it is not deleted. `teamPlaces` names, per team, its programmes and division
  for the admin's person page; Organisatie lists the teams per division. A module team works on
  a course as its members (`course_members`) or, linked as a whole, through `course_teams`
  (BESLUIT-2026-11-16-2); the course stays one person's.
- **Exporting a result (P30)** (`app/lib/export/`). A stage says what its result is
  (`OutputFormat.exportAs`); `formatsFor` picks the formats. Every result goes to one in-between
  model (`ExportDoc`, `toExportDoc`); each writer (`docx.ts`, `pptx.ts`, `md.ts`, in `writers.ts`)
  and the preview read only that model. PDF is the print page. **PowerPoint (30.4)** is offered
  only for `slides`: `toSlideDeck` (pure) reads the deck from the headings the stage names in
  `OutputFormat.slides` (opening, phases, closing; required for `slides`, validated at boot): an
  opening slide, a slide per phase with its list items as points, a closing slide, more than six
  points split over a next slide. The teacher's text goes in the speaker notes; the time plan and
  the check never go on a slide. `pptx.ts` (`pptxgenjs`) and `SlidePreview` both read the deck,
  through `withCover`: a title slide with the result's title opens it.
  **A PowerPoint template (30.7b):** a teacher uploads one on `/account`, a team's lead one on the
  team page, an admin the school's on Beheer → Organisatie (`/admin/slide-template`)
  (`slide_templates`, at most one per teacher, per team and for the school;
  `slideTemplates.server.ts` reads only one's own, one's teams' and the school's templates in the
  WHERE clause). `checkPptxTemplate` checks the bytes at the boundary (a real package, no macros, a
  cap on the unpacked size, a layout with a title and a body placeholder). In the export panel the
  teacher's first template (own, team, school) is chosen until they pick another or the standard
  (`?template=<id>`, a 404 for anyone who may not use it); `fillPptxTemplate` (`pptxTemplate.ts`,
  JSZip, no extra library) removes the template's own slides and writes the deck in the
  template's own layouts (`pptxLayouts.ts`): the title slide in its title layout, the rest in its
  "Title and Content" layout (by type, else by name, never the title layout), with the content
  placeholder named as the layout names it. So the master's logo, colours and fonts come along and
  nothing sets its own font. `fitPoints` estimates from the layout and master (area, insets, font
  size, line and paragraph spacing) how many points fit and moves the rest to a "(continued)"
  slide, never smaller: PowerPoint only shrinks text to fit once someone edits it. The notes
  come from the `pptxgenjs` file.
  **Excel (30.3)** is offered for `table` and `rubric`, and only when the result holds a table
  (`exportFormats`). `xlsx.ts` (`exceljs`, loaded only when used) makes a sheet per table, named
  after the heading above it (31 characters, unique), the header bold and frozen; `cellValue`
  makes a plain number a number (a Dutch `3,5` too) and leaves anything ambiguous (`1.250`) as
  text. A text cell is never a formula. The tools without AI hand their own `Sheet`s to
  `writeXlsx` in the browser (`ExcelDownload`): `gradeSheets`, `analysisSheets` (statistics
  only, never the score list) and `rubricSheet` (points in their own columns).
- **Pilot feedback.** Pure rules in `app/lib/pilot/` (answer options, `checkinDue`,
  `summarizeByTool`); storage in `feedback.server.ts` and `pilot.server.ts`. Under every saved
  result `ResultActions` shows the `FeedbackWidget`: a thumb, then optionally time saved
  (0/15/30/60+ min), quality 1-5 and a comment (`/api/feedback`). The Start page shows a short
  check-in (helped / annoyed / missing, `/api/checkin`) when the feature `pilotCheckin` is on and
  it is due: after 3 results, then at most once per 14 days; "Niet nu" counts too. `/admin/usage`
  has *Pilot per tool*: uses, thumbs, time, quality and comments since the start, plus the
  check-in answers, filtered per team with `?team=`.
- **Internship and thesis track (P38)** at `/tracks` ("Mijn begeleiding", feature
  `supervisionTracks`, on by default; BESLUIT-2026-11-12-11 and -15). Pure domain in
  `app/lib/tracks/`: `schema` (the seven `MILESTONES` as data, each with optional `tools`, a
  `panel` and `optional` (the second assessor: never counted, never the next step); `TrackDataSchema` with status, deadlines, visit dates and the confirmed OnStage texts,
  not `.strict()`), `progress` (`progress`, `nextStep`), `retention` (`purgeDate`), `history`
  (`feedbackHistory`, `weakPoints`), `feedforward` (`parseFeedforward`; only the `feedforward@v1` prompt
  and its eval use it since the drafts tab assesses with `stage-assessment`; its `JUDGEMENT` rule is
  also the `no-judgement` output guard of *Feedback op reflectie of POP*, P39.3), `secondAssessor` (`compareAssessors`) and `onstage` (`criteriaOf`, `draftFor`,
  `trackLine`). Storage in `tracks.server.ts` (`supervision_tracks`, `track_rounds`, owner-scoped);
  `trackRetention.server.ts` wipes what is past `purgeAfter`, per institution. The route
  `tracks.$id.tsx` composes one action per intent (`milestone`, `second-assessor`,
  `visit`, `onstage`, `close`), each in its own server file; the tab's working panel comes from
  `Milestone.panel`, closing from `Milestone.closes`, so nothing branches on a milestone id. A tool
  opened from a track (`?track=&milestone=`) gets its inputs through `InputField.prefillFromTrack`
  (`feedbackHistory`, `criteria`, `weakPoints`, and `milestone`: a select gets the tab's id only
  when it is one of its options, so `visit-prep` and `visit-report` serve both Visits and the
  Final interview, an assessment after the presentation) and keeps its result as a round with "Bewaar de
  feedback in …". A visit report (`visit-report`, `storesConversation: false`) is never stored and
  leaves through `WordDownload`, which builds the Word file in the browser.

## Stack

React Router 8 (framework mode, SSR) · TypeScript · Tailwind v4 (CSS-first) ·
SQLite via Drizzle + better-sqlite3 (local-first, schema auto-created) ·
multi-provider AI. Dev server on **port 5173** (`npm run dev`).

---

## Repository map

```
app/
  routes/            home · tool · settings · about · projects · api.stream (SSE)
  components/        AppShell · DynamicForm · GeneratorView · StageStepper · ToolControls · ResultPanel · ui
  lib/
    registry/        types.ts (the Tool abstraction) · validate.ts · tools/<tool>.ts · index.ts
    prompts/         <tool>.prompt.ts · index.ts (PROMPTS map) · files/<id>.{nl,en}.md
    ai/              types · models · provider · discover.server · adapters/{aisdk,cli} · sse
    template/        interpolate · buildSystemPrompt
    context/         types · format  (the context profile + hbo-i pack)
    i18n/            messages/{nl,en}/<ns>.ts · index · format · localized
    registry/        … · access.ts (roles + canUseTool) · boot.server.ts (boot validation)
    hooks/           useSandbox (shared values/profile/course/locked-mode across the tool surfaces)
    assessment-models/ schema · starters · pick (frameworks per document type), all pure
    courses/         types · bloom · schema · edit · alignment · intents · links (P20) · items · blueprintImport · import · evidence · findingText (P26) · packTags (P21) · improvements (P33), all pure
    agents/          types · registry · validate · schema · input · filter (P21 role agents), all pure
  server/            env · db (getDb seam) · schema · migrate · auth · availability.server · repositories/* (async, userId-scoped)
docs/                VISION.md · Audit-2026-07.md · Improvement-Plan.md · implementation/P0…P7
wiki/                this wiki
book/                The Pedagogical Promptbook (source material)
```

---

## Quality gates

```bash
npm test           # full node + DOM suite: registry, interpolation, buildSystemPrompt, i18n, the api.stream route, components (axe)
npm run typecheck  # react-router typegen + tsc
npm run check      # Biome (lint + format); a warning fails it too (--error-on-warnings)
npm run build      # production build
npm run test:e2e   # browser tests: the production build in Chromium, axe (WCAG 2.2 AA) + CSP
npm run test:mutation  # Stryker mutation testing on the core (slow; nightly in CI)
```

**Browser tests** (`e2e/`, Playwright). `npm run test:e2e` builds the app, seeds a throwaway
database (`e2e/.data/`, one teacher and one admin from `e2e/users.ts`) and opens every page in
`e2e/pages.ts` as the right user. Each page must load, have no axe violations at WCAG 2.2 AA and
log no CSP violation. A new key page is one line in `e2e/pages.ts`; `tests/e2e-setup.test.ts`
checks every path against the route table. Locally once: `npx playwright install chromium`.
CI runs it as its own job on every PR, next to the gate (BESLUIT-2026-11-12-1). The job installs
Chromium with `npx playwright install chromium`, without `--with-deps`: that runs `apt-get`, and
on 2026-11-11 the Ubuntu mirrors were unreachable from the runner, so the job failed before a
test ran (BESLUIT-2026-11-11-9). The runner image already has the libraries Chromium needs.
Emergency switch: *Settings → Secrets and variables → Actions → Variables*, `E2E_IN_CI` =
`false` skips the job (a skipped job counts as passed for a required check); a worker then runs
`npm run test:e2e` itself and puts the result in the PR (`AGENTS.md` says how in a sandbox with
its own browser, via `PLAYWRIGHT_CHROMIUM_PATH`).

**Fields on one line** (`app/app.css`, `e2e/field-alignment.spec.ts`). In a `grid` of fields, a
field is a `div` whose first child is a `label[for]` (or a label row), then the input, then
maybe a hint. One rule in `app.css` lets every such field share its rows with its neighbours
through CSS subgrid, so a long label or a hint never pushes one input below the next, and a
button in that grid spans the label and input rows. Nothing per screen: write the field the
usual way and it lines up. In a `flex items-end` row (fields and a button side by side), the
hint goes **under the row**, not in the field, or the button lines up with the hint instead of
the input. The browser test makes one label per row long and fails on any input or button that
is more than 2px off its neighbours.

**Mutation testing** (Stryker, `stryker.config.json`). Stryker makes small changes (mutants) to
the core, the registry logic (not its data: `tools/`, `goals.ts`, `keywords.ts`), auth, the
repositories, the rate limiter and the login throttle, and checks that a test fails for each one. A surviving mutant points at a line no test really pins
down. A full run takes far longer than the gate, so it is not part of it: the workflow
`.github/workflows/mutation.yml` runs it nightly and by hand (*Run workflow*), and keeps the HTML
report as the `mutation-report` artifact. The score is advisory (no `break` threshold yet). One
file locally: `npx stryker run --mutate app/server/rateLimit.server.ts`.
`tests/deploy/mutation-testing.test.ts` checks that every mutate pattern still matches a file, so a
moved module cannot drop out silently.

A Biome warning (dead code, a non-null assertion) fails the gate just like an error
(`tests/quality-gate.test.ts`). Fix the cause; don't add a `biome-ignore`. Every Biome a11y rule
is on; a wrapper that renders a native control (`Select`, `StandSelect`) is listed in
`noLabelWithoutControl.inputComponents`, so a `<label>` around it counts as labelled.

**Security scanning** runs on GitHub itself (`tests/security-scan.test.ts`). The CI job `audit`
runs `npm audit`: production dependencies must be clean from *moderate* up, the whole tree (dev
tools such as Stryker too) blocks only from *high*, so a moderate finding deep in dev tooling
doesn't need an `overrides` workaround. The whole-tree step is `scripts/audit.ts`: a high advisory
in a dev tool that has no fix yet may be let through by a dated exception in
`config/audit-exceptions.json` (advisory id, package, reason, at most three months); after its
`until` date the check is red again (BESLUIT-2026-11-17-7). Production has no exceptions. `.github/workflows/codeql.yml` runs CodeQL
(`security-extended`) on every pull request, on `main` and weekly; findings appear under
*Security › Code scanning*. `.github/dependabot.yml` opens weekly update PRs for npm and GitHub
Actions: minor and patch bundled in one PR per ecosystem, each major version apart.

## Related

- [Context Model](Context-Model.md) · [Tools](Tools.md) ·
  [Internationalization](Internationalization.md) · [Adding a Tool or Pack](Adding-a-Tool-or-Pack.md)
- [Authentication](Authentication.md) · [Deployment](Deployment.md) ·
  [Compliance](Compliance.md)
- Program docs: [audit](../docs/Audit-2026-07.md) · [improvement plan](../docs/Improvement-Plan.md) ·
  [phase briefs](../docs/implementation/README.md)
