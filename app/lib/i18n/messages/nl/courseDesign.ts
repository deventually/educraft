/** The course wizard: how a new course starts, step 1 (outcomes), 2 (tests) and 3 (lessons). */
export const courseDesign = {
  assessments: {
    again: "Nieuw voorstel",
    errors: {
      failed:
        "Het lukte niet om een toetsprogramma voor te stellen. Probeer het opnieuw, of voeg de toetsen zelf toe.",
      invalid: "Noem de toetsvormen en wat er anders moet elk in hooguit 500 tekens.",
      nothing:
        "De AI heeft meer nodig om een toetsprogramma voor te stellen. Lees de toelichting hieronder.",
      notReady:
        "Een toetsprogramma laten voorstellen kan als de cursus leeruitkomsten heeft en nog geen toetsen.",
      quota:
        "AI-limiet bereikt: je ruimte voor deze maand is op, of je gebruikte vandaag heel veel AI (dan kan het morgen weer). Op de pagina Gebruik zie je je maand.",
    },
    forms: "Toetsvormen die jullie gebruiken",
    formsHelp:
      "Niet verplicht. Bijvoorbeeld: kennistoets, beroepsproduct, presentatie. Dan kiest de AI uit deze vormen.",
    intro:
      "De leeruitkomsten staan. Hoe weet je dat studenten ze beheersen? De AI stelt summatieve toetsen met een weging voor, en formatieve oefenmomenten ervoor. Jij kiest wat erin komt.",
    pending: "De AI stelt een toetsprogramma voor…",
    proposalIntro:
      "De AI maakte dit toetsprogramma bij je leeruitkomsten. Vink aan wat in de cursus komt en pas aan waar nodig. De wegingen zijn een voorstel: jij beslist als examinator.",
    ready: "Toetsprogramma klaar. Kies wat in de cursus komt.",
    remark: "Wat moet er anders?",
    remarkHelp:
      "Niet verplicht. Zeg wat je aan het voorstel hieronder wilt veranderen, bijvoorbeeld: één eindopdracht in plaats van twee toetsen, of geen presentaties. De AI houdt de rest zoveel mogelijk gelijk.",
    submit: "Toetsprogramma voorstellen",
    title: "Volgende stap: het toetsprogramma",
    uncovered: "Deze leeruitkomsten zitten in geen summatieve toets: {list}",
    weight: "Weging (voorstel van de AI)",
    weightsOff: "De voorgestelde wegingen tellen niet op tot 100%. Pas ze aan voordat je toevoegt.",
  },
  description: {
    course: "Waar gaat de cursus over?",
    lesson: "Waar gaat de les over?",
    test: "Waar gaat de toets over?",
    workshop: "Waar gaat de workshop over?",
  },
  descriptionHelp: {
    course:
      "Twee tot vijf zinnen: waar gaat de cursus over, en wat moeten studenten aan het eind kunnen? De AI gebruikt ook de onderwijscontext en de disciplines van de cursus.",
    lesson:
      "Twee tot vijf zinnen: waar gaat de les over, en wat moeten studenten aan het eind van de les kunnen? De AI gebruikt ook de onderwijscontext en de duur van de les.",
    test: "Twee tot vijf zinnen: wat toetst de toets, en wat moeten studenten laten zien? De AI gebruikt ook de onderwijscontext.",
    workshop:
      "Twee tot vijf zinnen: waar gaat de workshop over, en wat moeten deelnemers aan het eind kunnen? De AI gebruikt ook de onderwijscontext en de duur van de workshop.",
  },
  ec: "Studielast (EC)",
  errors: {
    failed:
      "Het lukte niet om leeruitkomsten voor te stellen. Probeer het opnieuw, of schrijf ze zelf.",
    invalid: "Beschrijf de cursus in een paar zinnen (hooguit 2000 tekens).",
    nothing:
      "De AI heeft meer nodig om leeruitkomsten voor te stellen. Lees de toelichting hieronder en vul je beschrijving aan.",
    quota:
      "AI-limiet bereikt: je ruimte voor deze maand is op, of je gebruikte vandaag heel veel AI (dan kan het morgen weer). Op de pagina Gebruik zie je je maand.",
  },
  later: "Later",
  laterHelp:
    "Dit voorstel laat je liggen. De stap blijft hier op Ontwerp staan, en je kunt hem altijd opnieuw starten.",
  lessons: {
    added:
      "{n} lessen en opdrachten toegevoegd. Je vindt ze per week op Ontwerp; vanuit elke les helpt Les voorbereiden verder.",
    apply: "Lessen toevoegen",
    errors: {
      failed:
        "Het lukte niet om een lessenreeks voor te stellen. Probeer het opnieuw, of voeg de lessen zelf toe.",
      invalid: "Vul hele getallen in en beschrijf je wensen in hooguit 500 tekens.",
      nothing:
        "De AI heeft meer nodig om een lessenreeks voor te stellen. Lees de toelichting hieronder.",
      notReady:
        "Een lessenreeks laten voorstellen kan als de cursus leeruitkomsten en toetsen heeft en nog geen lessen.",
      quota:
        "AI-limiet bereikt: je ruimte voor deze maand is op, of je gebruikte vandaag heel veel AI (dan kan het morgen weer). Op de pagina Gebruik zie je je maand.",
    },
    intro:
      "De leeruitkomsten en toetsen staan. Hoe komen studenten daar? De AI stelt per week lessen en opdrachten voor, elk met een lesdoel, die de leeruitkomsten behandelen vóór ze getoetst worden. Jij kiest wat erin komt.",
    late: "Leeruitkomst {n} wordt in week {week} getoetst ({test}), maar komt pas daarna voor het eerst in een les.",
    lessonN: "Les {n}",
    noWeek: "Zonder week",
    numbersHelp: "Niet verplicht. Wat je hier invult, komt ook in het lesrooster.",
    pending: "De AI stelt een lessenreeks voor…",
    proposalIntro:
      "De AI maakte deze lessenreeks bij je leeruitkomsten en toetsen. Vink aan wat in de cursus komt en pas aan waar nodig; de inhoud van elke les werk je later uit met Les voorbereiden.",
    ready: "Lessenreeks klaar. Kies wat in de cursus komt.",
    sessionsPerWeek: "Lesmomenten per week",
    submit: "Lessenreeks voorstellen",
    title: "Volgende stap: de lessenreeks",
    untaught: "Deze leeruitkomsten komen in geen les: {list}",
    week: "Week {n}",
    weeks: "Aantal weken",
    wishes: "Wensen voor de planning",
    wishesHelp:
      "Niet verplicht. Bijvoorbeeld: week 4 is projectweek, of elke week begint met een hoorcollege.",
  },
  methods: {
    add: "Werkvorm toevoegen",
    added: "{n} werkvormen staan nu in de les.",
    addTitle: "Zelf een werkvorm toevoegen",
    apply: "In de les zetten",
    ask: "Werkvormen laten voorstellen",
    cleared: "De werkvormen zijn uit de les gehaald.",
    errors: {
      duplicate: "Deze werkvorm staat al in de les.",
      failed:
        "Het lukte niet om werkvormen voor te stellen. Probeer het opnieuw, of voeg ze zelf toe.",
      full: "Een les heeft hooguit 8 werkvormen. Haal er eerst een weg.",
      invalid: "Vul hele minuten in en beschrijf je wensen in hooguit 500 tekens.",
      nothing:
        "De AI heeft meer nodig om werkvormen voor te stellen. Lees de toelichting hieronder.",
      notReady:
        "Werkvormen laten voorstellen kan bij een les van deze cursus, niet bij een opdracht.",
      quota:
        "AI-limiet bereikt: je ruimte voor deze maand is op, of je gebruikte vandaag heel veel AI (dan kan het morgen weer). Op de pagina Gebruik zie je je maand.",
    },
    lessonMinutes: "Hoe lang duurt de les? (minuten)",
    lessonMinutesHelp: "Niet verplicht. Wat je hier invult, komt ook in het lesrooster.",
    method: "Werkvorm",
    minutes: "Minuten",
    minutesShort: "{n} min",
    noSource: "Voorstel van de app, zonder bron.",
    note: "Waar gaat het over?",
    notNow: "Niet nu",
    overBy: "Het voorstel duurt {n} minuten langer dan de les. Vink iets uit of maak het korter.",
    pending: "De AI stelt werkvormen voor…",
    proposalIntro:
      "De AI stelt deze opbouw voor. Vink aan wat in de les komt en pas de minuten aan. De inhoud werk je later uit met Les voorbereiden.",
    proposalTitle: "Voorstel: werkvormen voor {title}",
    ready: "Werkvormen klaar. Kies wat in de les komt.",
    source: {
      assessment: "Waarop dit rust: een toets van de cursus.",
      context: "Waarop dit rust: je onderwijscontext.",
      goal: "Waarop dit rust: het lesdoel.",
      outcome: "Waarop dit rust: een leeruitkomst van de les.",
      strategy: "Waarop dit rust: de leerstrategie van deze werkvorm.",
      wishes: "Waarop dit rust: je wens voor deze les.",
    },
    strategies: "Leerstrategieën",
    submit: "Werkvormen voorstellen",
    title: "Werkvormen",
    total: "Samen {n} minuten",
    totalOf: "Samen {n} van {total} minuten",
    why: "Waarom?",
    wishes: "Wensen voor deze les",
    wishesHelp: "Niet verplicht. Bijvoorbeeld: meer samenwerken, of geen groepswerk.",
  },
  numbersHelp:
    "Niet verplicht. Wat je hier invult, komt ook in de cursusgegevens en het lesrooster.",
  pending: "De AI stelt leeruitkomsten voor…",
  proposalIntro:
    "De AI maakte dit voorstel uit je beschrijving. Vink aan wat in de cursus komt en pas de tekst aan waar nodig; alles blijft van jou.",
  proposalTitle: "AI-voorstel",
  ready: "Voorstel klaar. Kies wat in de cursus komt.",
  start: {
    blank: {
      body: "Je schrijft de leeruitkomsten zelf.",
      cta: "Naar leeruitkomsten",
      title: "Begin leeg",
    },
    design: {
      body: {
        course:
          "Beschrijf de cursus in een paar zinnen. De AI stelt leeruitkomsten met succescriteria voor; jij kiest en past aan.",
        lesson:
          "Beschrijf de les in een paar zinnen. De AI stelt een of twee lesdoelen met succescriteria voor; jij kiest en past aan.",
        test: "Beschrijf de toets in een paar zinnen. De AI stelt de leeruitkomsten voor die hij toetst, met succescriteria; jij kiest en past aan.",
        workshop:
          "Beschrijf de workshop in een paar zinnen. De AI stelt een paar leeruitkomsten met succescriteria voor; jij kiest en past aan.",
      },
      title: "In grote lijnen ontwerpen",
    },
    document: {
      body: "Heb je al een OER, studiehandleiding of toetsmatrijs? Haal de leeruitkomsten en toetsen daaruit.",
      cta: "Naar importeren",
      title: "Begin met een document",
    },
    intro: {
      course: "Je cursus is nog leeg. Kies hoe je begint; je kunt later alles aanpassen.",
      lesson:
        "Je les heeft nog geen leeruitkomsten. Kies hoe je begint; je kunt later alles aanpassen.",
      test: "Je toets heeft nog geen leeruitkomsten. Kies hoe je begint; je kunt later alles aanpassen.",
      workshop: "Je workshop is nog leeg. Kies hoe je begint; je kunt later alles aanpassen.",
    },
    title: "Hoe wil je beginnen?",
  },
  submit: "Leeruitkomsten voorstellen",
  weeks: "Aantal weken",
};
