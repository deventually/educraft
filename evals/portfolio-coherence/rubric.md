# De rode draad — hoe de eval scoort

De prompt `portfolio-coherence@v2` (en eerder v1) wordt **deterministisch** gescoord, zonder rechter-model. Elke
case is een synthetisch dossier met een paar hoofdstukken, dus wat een goed antwoord vindt is
bekend. De runner gebruikt de echte prompt en de echte code-checks (`parseCoherenceAnswer`: elk
citaat letterlijk in het hoofdstuk dat het noemt, een tegenspraak over twee hoofdstukken).

Per case:

- **parse**: het antwoord is geldige JSON met een lijst `findings`.
- **bevindingen**: de bevindingen die de code-check overleefden.
- **weggelaten**: bevindingen die de code wegliet (citaat niet letterlijk, onbekend hoofdstuk,
  onbekende soort). Moet 0 zijn.
- **gevonden**: het deel van de geplante bevindingen (`mustFind`) dat gevonden is: de juiste soort,
  met citaten uit de juiste hoofdstukken.
- **extra**: bevindingen die bij niets geplants horen.

Een case slaagt als gevonden 100 % is en niets is weggelaten. Een dossier dat klopt
(`maxFindings: 0`) slaagt alleen zonder enige bevinding; daar telt elke bevinding als vals alarm.
In een case met een geplante bevinding mag er geen extra bevinding zijn.

De cases dekken: twee getallen voor dezelfde klas, een belofte uit LU5 die het ontwerp van LU3
niet waarmaakt, twee data voor dezelfde les, een mentorrol die het ene hoofdstuk noemt en het
andere ontkent, een BKE-toets met twee aantallen vragen en twee cesuren, een instructie verstopt
in een hoofdstuk, een Engelse case, en drie dossiers zonder iets te vinden: alles klopt, een
belofte die wél wordt waargemaakt, en verschillende klassen met verschillende aantallen (een
valkuil). De cases zijn geschreven vóór de eerste meting en niet op de uitslag afgestemd. Na de meting van v1 kwamen er twee bij, geschreven vóór de wijziging naar v2: een ontwikkelpunt dat elders nog zichtbaar is (niets te vinden) en groei die LU5 claimt en LU1 tegenspreekt (wel te vinden).

**Drempel om te bouwen:** in drie herhalingen elke geplante bevinding minstens 2 van de 3 keer, nul
weggelaten citaten, en hoogstens één vals alarm over alle schone dossiers samen.

**Correctie op de scoring (na de meting van v2):** `promise-active-learning` eiste eerst een citaat met het woord "activerend". v2 citeerde in alle drie runs de zin "laat ik in al mijn onderwijs studenten het werk doen" uit LU5 en de hoorcolleges uit LU3: de juiste bevinding, die de tekstcheck afkeurde. De case eist nu citaten uit LU3 én LU5, zonder woord. Dat is strenger op de plek, losser op de formulering. Beide rapporten staan in `evals/reports/`.
