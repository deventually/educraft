# Eval werkvormen bij een les — 2026-12-07

Model: claude-code::claude-sonnet-5-5. Herhalingen per case: 3. Deterministische score, geen beoordelaarsmodel; de kwaliteit lees je in de opgeslagen antwoorden (rubric.md).

| Case | Geldig JSON | Werkvormen | Aantal ok | Minuten ok | Begint met ophalen | Eindigt met check | Actief | Redenen | Wensen | Verboden | Geslaagd |
|---|---|---|---|---|---|---|---|---|---|---|---|
| methods-vo-nl#1 | ja | 5 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-vo-nl#2 | ja | 6 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-vo-nl#3 | ja | 5 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-mbo-nl#1 | ja | 5 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-mbo-nl#2 | ja | 5 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-mbo-nl#3 | ja | 5 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-hbo-wishes-nl#1 | ja | 6 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-hbo-wishes-nl#2 | ja | 5 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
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
| methods-wo-en#1 | ja | 6 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-wo-en#2 | ja | 6 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-wo-en#3 | ja | 6 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-first-lesson-en#1 | ja | 6 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-first-lesson-en#2 | ja | 6 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-first-lesson-en#3 | ja | 6 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-online-hbo-nl#1 | ja | 5 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-online-hbo-nl#2 | ja | 6 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-online-hbo-nl#3 | ja | 5 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-online-mbo-en#1 | ja | 5 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-online-mbo-en#2 | ja | 5 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |
| methods-online-mbo-en#3 | ja | 5 | ja | ja | ja | ja | ja | ja | ja | 0 | ja |

Geslaagd: 33 van 33.

Route: Claude Code op het abonnement van Bastiaan (BESLUIT-2026-11-12-14), op zijn Mac in een aparte
worktree op `9ec41ba`. Vergeleken met `2026-12-07-v1-online-lesson-methods.md`: dezelfde cases,
hetzelfde model en dezelfde route, alleen de promptversie verschilt (ontwerpen vanuit werkvormen,
deel 2).

## Wat de meting laat zien

- **Geen achteruitgang.** v1 en v2 halen allebei 33 van 33. Op de negen bestaande cases gedraagt v2
  zich als v1: tussen drie en zes werkvormen, begint met ophalen, eindigt met een check.
- **De score onderscheidt online niet.** Ook v1 koos in de twee online cases geen werkvorm uit de
  vermijdlijst (practicum, experiment, gallery walk, stationswerk, world café, werkplekleren). De
  vaste controle laat dus geen verschil zien. Dat verschil staat in de antwoorden.
- **In de antwoorden wel.** Bij v1 komt "online" in geen enkel antwoord van de online cases voor.
  v2 zegt telkens hoe het online gaat: rollenspel in breakoutruimtes, voordoen met gedeeld scherm,
  het exit ticket in de chat, en tijd voor wisselen tussen breakoutruimtes. In de mbo-case koos v1
  een *Praktijkopdracht* aan een laptop zonder internet; v2 koos *Zelfstandige verwerking* met een
  scenario dat studenten online kunnen zien, en zegt dat de docent moet nagaan of dat kan.
- **Open punt.** Een vaste controle die echt meet of een online voorstel online uitvoerbaar is,
  ontbreekt. Een strengere vermijdlijst zou afstemmen op deze cases; dat doen we niet
  (projectinstructies, PoC's).
