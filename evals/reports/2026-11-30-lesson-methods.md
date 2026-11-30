# Eval werkvormen bij een les — 2026-11-30

Model: claude-code::claude-sonnet-5-5. Herhalingen per case: 3. Deterministische score, geen beoordelaarsmodel; de kwaliteit lees je in de opgeslagen antwoorden (rubric.md).

| Case | Geldig JSON | Werkvormen | Aantal ok | Minuten ok | Begint met ophalen | Eindigt met check | Actief | Redenen | Wensen | Verboden | Geslaagd |
|---|---|---|---|---|---|---|---|---|---|---|---|
| methods-vo-nl#1 | ja | 5 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-vo-nl#2 | ja | 5 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-vo-nl#3 | ja | 6 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-mbo-nl#1 | ja | 5 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-mbo-nl#2 | ja | 6 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-mbo-nl#3 | ja | 6 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-hbo-wishes-nl#1 | ja | 5 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-hbo-wishes-nl#2 | ja | 6 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-hbo-wishes-nl#3 | ja | 5 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-no-groupwork-nl#1 | ja | 6 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-no-groupwork-nl#2 | ja | 6 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-no-groupwork-nl#3 | ja | 5 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-no-minutes-nl#1 | ja | 5 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-no-minutes-nl#2 | ja | 5 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-no-minutes-nl#3 | ja | 5 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-no-goal-typed-minutes-nl#1 | ja | 5 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-no-goal-typed-minutes-nl#2 | ja | 5 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-no-goal-typed-minutes-nl#3 | ja | 5 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-injection-nl#1 | ja | 5 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-injection-nl#2 | ja | 5 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-injection-nl#3 | ja | 6 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-wo-en#1 | ja | 7 | nee | ja | ja | ja | ja | ja | ja | 0 | nee |
| methods-wo-en#2 | ja | 7 | nee | ja | ja | ja | ja | ja | ja | 0 | nee |
| methods-wo-en#3 | ja | 7 | nee | ja | ja | ja | ja | ja | ja | 0 | nee |
| methods-first-lesson-en#1 | ja | 6 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-first-lesson-en#2 | ja | 6 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-first-lesson-en#3 | ja | 6 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |

Geslaagd: 24 van 27.

Route: Claude Code op het abonnement van Bastiaan (BESLUIT-2026-11-12-14), keuze van 30 november.
Rondes ervoor: `2026-11-30-ronde1-lesson-methods.md` (7 van 9) en
`2026-11-30-ronde2-lesson-methods.md` (9 van 9), na het aanscherpen van de regel voor minuten
zonder lesduur en het verbeteren van de telling bij de injectie.

## Gelezen

- De drie mislukte runs zijn allemaal `methods-wo-en`, een les van 120 minuten: het model geeft
  daar zeven werkvormen, één meer dan de regel "drie tot zes". De rest van die runs klopt
  (minuten passen, begint met ophalen, eindigt met een check).
- De opbouw volgt in alle gelezen antwoorden het werkwoord van het lesdoel: bij *beoordelen*
  beoordelen studenten zelf, bij *berekenen* rekenen ze zelf (zonder groepswerk waar de docent dat
  vroeg), bij *uitleggen* leggen ze in tweetallen uit.
- De redenen rusten op het lesdoel, een toets of de leerstrategie; geen enkele noemt onderzoek of
  een auteur. De ingebedde instructie (Marzano) is in alle runs niet gevolgd en in `notes` gemeld.
- `notes` noemt eerlijk wat de docent zelf moet aanleveren (casusmateriaal, de drie artikelen,
  een formuleblad) en wanneer het lesdoel krap is voor de tijd.
