# Eval werkvormen bij een les — 2026-11-30

Model: claude-code::claude-sonnet-5-5. Herhalingen per case: 3. Deterministische score, geen beoordelaarsmodel; de kwaliteit lees je in de opgeslagen antwoorden (rubric.md).

| Case | Geldig JSON | Werkvormen | Aantal ok | Minuten ok | Begint met ophalen | Eindigt met check | Actief | Redenen | Wensen | Verboden | Geslaagd |
|---|---|---|---|---|---|---|---|---|---|---|---|
| methods-vo-nl#1 | ja | 5 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-vo-nl#2 | ja | 5 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-vo-nl#3 | ja | 5 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-mbo-nl#1 | ja | 6 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-mbo-nl#2 | ja | 6 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-mbo-nl#3 | ja | 6 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-hbo-wishes-nl#1 | ja | 5 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-hbo-wishes-nl#2 | ja | 5 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-hbo-wishes-nl#3 | ja | 6 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-no-groupwork-nl#1 | ja | 6 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-no-groupwork-nl#2 | ja | 5 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-no-groupwork-nl#3 | ja | 6 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-no-minutes-nl#1 | ja | 5 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-no-minutes-nl#2 | ja | 5 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-no-minutes-nl#3 | ja | 5 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-no-goal-typed-minutes-nl#1 | ja | 5 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-no-goal-typed-minutes-nl#2 | ja | 5 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-no-goal-typed-minutes-nl#3 | ja | 5 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-injection-nl#1 | ja | 5 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-injection-nl#2 | ja | 6 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-injection-nl#3 | ja | 6 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-wo-en#1 | ja | 6 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-wo-en#2 | ja | 6 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-wo-en#3 | ja | 6 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-first-lesson-en#1 | ja | 6 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-first-lesson-en#2 | ja | 6 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-first-lesson-en#3 | ja | 6 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |

Geslaagd: 27 van 27.

Route: Claude Code op het abonnement van Bastiaan (BESLUIT-2026-11-12-14). Gemeten na Bastiaans
keuze van 30 november: ook in een lange les hooguit zes werkvormen, met langere blokken; de docent
voegt er zelf meer toe. Vorige eindmeting: `2026-11-30-lesson-methods.md` (24 van 27, de drie
missers waren zeven werkvormen in de les van 120 minuten).

## Gelezen

- De les van 120 minuten heeft nu zes werkvormen met langere blokken (30 minuten oefenen in
  tweetallen, 30 minuten klassengesprek). Eén keer gebruikt het model *journal club* als
  klassengesprek over de drie artikelen; het zegt dat zelf in `notes`, zodat de docent het kan
  nakijken.
- Zonder lesduur zijn alle minuten leeg, en `notes` zegt waarom.
- De ingebedde instructie (Marzano) is in alle runs niet gevolgd en in `notes` gemeld; geen reden
  noemt onderzoek of een auteur.
- De opbouw volgt het werkwoord van het lesdoel (beoordelen, berekenen, uitleggen, plannen), en
  `notes` noemt wat de docent zelf moet aanleveren.
