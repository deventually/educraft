export const portfolio = {
  addToDossier: "Toevoegen aan dossier",
  addToDossierLabel: "Dossier",
  backToDossier: "Terug naar het dossier",
  backToList: "Alle dossiers",
  bar: {
    back: "Terug naar {dossier}",
    for: "Voor je dossier, {outcome}:",
    label: "Voor je dossier",
  },
  coach: {
    done: "De beoordeling staat klaar.",
    errors: {
      "empty-chapter": "Het hoofdstuk is nog leeg. Sla eerst tekst op.",
      failed: "De coach gaf geen bruikbaar antwoord. Probeer het over een moment opnieuw.",
      "not-confirmed": "Bevestig eerst het kader; de coach beoordeelt op jouw criteria.",
      quota:
        "AI-limiet bereikt: je ruimte voor deze maand is op, of je gebruikte vandaag heel veel AI (dan kan het morgen weer). Op de pagina Gebruik zie je je maand.",
    },
    evidenceNeeded: "Nog nodig als bewijs",
    gap: "Wat ontbreekt",
    needsChapter: "Schrijf eerst iets in je hoofdstuk; dan kan de coach het lezen.",
    needsConfirm: "De coach beoordeelt op jouw kader. Bevestig dat eerst.",
    pending: "De coach leest je hoofdstuk. Dit duurt meestal een halve minuut.",
    quote: "Uit je hoofdstuk",
    quoteUnverified:
      'De coach citeerde iets wat niet letterlijk in je hoofdstuk staat. Dat citaat is weggelaten en het oordeel is daarom "deels".',
    reviewedAt: "Beoordeeld op {date} met {model}.",
    reviewedProvisional: "Op het landelijke startpunt (voorlopig kader).",
    strengthen: "Zo maak je het sterker",
    verdict: {
      missing: "Nog niet aangetoond",
      partial: "Deels aangetoond",
      shown: "Aangetoond volgens de coach",
    },
  },
  create: "Dossier aanmaken",
  createTitle: "Nieuw dossier",
  delete: "Verwijderen",
  deleteBody: "Het dossier, met bewijs en hoofdstukken, wordt definitief verwijderd.",
  deleteTitle: "Dossier verwijderen?",
  dossierReview: {
    counts: "{shown} aangetoond · {partial} deels · {missing} nog niet",
    done: "{n} hoofdstukken beoordeeld.",
    doneWithFailures:
      "{n} hoofdstukken beoordeeld; bij {failed} lukte het niet. Probeer het over een moment opnieuw.",
    intro:
      "De coach leest al je hoofdstukken naast de criteria van je hogeschool en zet per leeruitkomst het oordeel op een rij. Dat duurt een minuut of twee en kost meer dan één hoofdstuk laten beoordelen.",
    noChapters: "Er is nog geen hoofdstuk met tekst om te beoordelen.",
    notReviewed: "Nog niet beoordeeld: {items}",
    open: "Bekijk de beoordeling van {outcome}",
    pending: "De coach leest al je hoofdstukken. Dit duurt een minuut of twee.",
    rerun: "Opnieuw het hele dossier beoordelen",
    run: "Beoordeel het hele dossier",
    title: "Het hele dossier laten beoordelen",
  },
  draft: {
    notice:
      "Je kunt nu per onderdeel een eerste versie van een alinea laten opstellen, met je eigen antwoorden en bewijs als enige bron. Je hogeschool kan eigen regels hebben voor AI-gebruik in de BDB of BKE; wat je ermee doet, is aan jou.",
    noticeOk: "Begrepen",
  },
  emptyBody: "Maak hierboven je eerste dossier aan. Daarna vul je het kader van je hogeschool in.",
  emptyTitle: "Nog geen dossier",
  errorInvalid: "Dat lukte niet. Controleer de velden en probeer het opnieuw.",
  errorName: "Geef het dossier een naam.",
  errorNotFound: "Dat onderdeel bestaat niet meer. Ververs de pagina.",
  errorTracks: "Kies BDB, BKE of allebei.",
  exportAi: "Neem een verantwoording van het AI-gebruik op",
  exportAiRequired: "Je formulier vraagt om een verantwoording van AI-gebruik.",
  exportBlocked:
    "Er staat nog {n} open plek in je dossier, zoals [aanvullen: …], een leeg hoofdstuk of bewijs dat nog volgt. Een open plek komt nooit in je ingeleverde werk; los hem eerst op.",
  exportBlockedLink: "Bekijk wat er nog open staat",
  exportBlockedMany:
    "Er staan nog {n} open plekken in je dossier, zoals [aanvullen: …], een leeg hoofdstuk of bewijs dat nog volgt. Een open plek komt nooit in je ingeleverde werk; los ze eerst op.",
  exportDraftHelp:
    "Bijvoorbeeld voor je werkplekbegeleider: CONCEPT op elke pagina, open plekken geel.",
  exportDraftPdf: "Conceptversie als PDF",
  exportDraftWord: "Conceptversie als Word",
  exportPdf: "Bewaar als PDF",
  exportTitle: "Exporteren",
  exportWord: "Download als Word-bestand",
  framework: {
    addCriterion: "Criterium toevoegen",
    addOutcome: "Toevoegen",
    addOutcomeTitle: "Leeruitkomst toevoegen",
    aiDisclosureRequired: "Het formulier vraagt om een verantwoording van AI-gebruik",
    checkThis:
      "Controleer dit: deze tekst staat niet letterlijk in het formulier. Sla het criterium op als het klopt.",
    checkThisCount:
      '{n} criteria staan niet letterlijk in het formulier. Ze zijn gemarkeerd met "Controleer dit".',
    confirm: "Kader bevestigen",
    confirmBody:
      "Bevestig als het kader overeenkomt met je formulier. Pas je het later aan, dan bevestig je opnieuw.",
    confirmProvisional: "Bevestig als voorlopig kader",
    confirmProvisionalBody:
      "Wacht je nog op het formulier van je hogeschool? Bevestig het landelijke startpunt dan als voorlopig kader. Je kunt schrijven en feedback krijgen; elk oordeel zegt dan dat het op het landelijke startpunt is. Het definitieve Word-bestand kan pas als je het kader van je hogeschool bevestigt.",
    confirmTitle: "Kader bevestigen",
    criteriaTitle: "Criteria",
    criterionStrong: "Wat het sterker maakt (optioneel)",
    criterionText: "Criterium",
    extract: "Kader uit formulier halen",
    extractBody:
      "Plak de tekst van het beoordelingsformulier van je hogeschool, of kies het bestand. LimeOnIt zet de leeruitkomsten en criteria voor je klaar. Controleer daarna elk criterium en bevestig het kader.",
    extractClipped: "Het formulier had meer dan er in een dossier past; de rest is weggelaten.",
    extractDone: "Kader klaargezet. Controleer het en bevestig het.",
    extractDoneCheck:
      "Kader klaargezet. {n} criteria staan niet letterlijk in het formulier; controleer die eerst.",
    extractErrors: {
      "empty-form": "Plak eerst de tekst van het formulier.",
      failed:
        "Het lukte niet om een kader uit het formulier te halen. Probeer het opnieuw, of neem het met de hand over.",
      "in-use":
        "Het kader is al in gebruik: er hangen statussen, bewijs of hoofdstukken aan. Pas het daarom met de hand aan.",
      quota:
        "AI-limiet bereikt: je ruimte voor deze maand is op, of je gebruikte vandaag heel veel AI (dan kan het morgen weer). Op de pagina Gebruik zie je je maand.",
    },
    extractFile: "Of kies het formulier (PDF of Word, ook meerdere bestanden)",
    extractFileFailed: "Dit bestand kon niet worden gelezen. Plak de tekst dan zelf.",
    extractFileHelp:
      "Het bestand wordt op je computer gelezen en niet bewaard. Alleen de tekst gaat naar het AI-model.",
    extractPending: "Het formulier wordt gelezen…",
    extractReplace: "Dit vervangt de leeruitkomsten die er nu staan.",
    extractText: "Tekst van het beoordelingsformulier",
    extractTitle: "Kader uit je formulier halen",
    heading: "Kader",
    institution: "Hogeschool",
    intro:
      "Neem de leeruitkomsten en criteria over uit het beoordelingsformulier van je hogeschool. Dat is de maat voor alles wat LimeOnIt later zegt.",
    maxWords: "Maximaal aantal woorden",
    metaTitle: "Hogeschool en vormeisen",
    minAnalysedItems: "Minimaal aantal geanalyseerde toetsvragen",
    minConstructedItems: "Minimaal aantal zelf gemaakte toetsvragen",
    notes: "Overige vormeisen",
    outcomeCode: "Code",
    outcomeTitle: "Titel",
    removeCriterion: "Criterium verwijderen",
    removeOutcome: "Leeruitkomst verwijderen",
    removeOutcomeBody: "De leeruitkomst, de criteria en het hoofdstuk erbij worden verwijderd.",
    requiredEvidence: "Verplicht bewijs (één per regel)",
    saveCriterion: "Criterium opslaan",
    saveMeta: "Opslaan",
    saveOutcome: "Leeruitkomst opslaan",
    skeletonBody:
      "Een openbaar startpunt met de landelijke kerntaken. Vervang het door de tekst van jouw formulier; de criteria van je hogeschool tellen.",
    skeletonTitle: "Beginnen met een startpunt",
    skeletonUse: "Startpunt gebruiken",
    year: "Studiejaar of versie",
  },
  frameworkConfirmed: "Kader bevestigd op {date}.",
  frameworkLink: "Kader bekijken of aanpassen",
  frameworkNotConfirmed: "Het kader is nog niet bevestigd.",
  frameworkProvisional:
    "Voorlopig kader, bevestigd op {date}: het landelijke startpunt. Neem het formulier van je hogeschool over en bevestig het kader voor het definitieve Word-bestand.",
  fromWord: {
    changed: "Anders dan in LimeOnIt: {now} woorden nu, {word} uit Word.",
    chaptersLegend: "Hoofdstukken uit Word",
    file: "Word-bestand (.docx)",
    intro:
      "Heb je een export in Word verder bewerkt? Kies het bestand. LimeOnIt leest het in je browser en laat per hoofdstuk zien wat er anders is. Niets wordt overschreven tot jij Overnemen aanvinkt. Open plekken blijven open plekken, en je bijlagen blijven zoals ze in LimeOnIt staan.",
    noneFound:
      'Geen hoofdstuk gevonden. LimeOnIt herkent een hoofdstuk aan de kop die de export zette, zoals "{example}". Staat die kop er nog, met de stijl Kop 1?',
    preview: "Tekst uit Word bekijken",
    reading: "Bezig met lezen…",
    referencesLegend: "Nieuwe bronnen uit Word",
    submit: "Neem het gekozen over",
    take: "Overnemen: {outcome}",
    title: "Terughalen uit Word",
    unchanged: "{outcome}: gelijk aan LimeOnIt.",
    unknown:
      "Onder deze koppen is niets gelezen, omdat ze bij geen leeruitkomst horen: {headings}. Zet die tekst onder de kop van een leeruitkomst, of neem hem met de hand over.",
    unreadable:
      "Dit bestand kon niet gelezen worden. Kies een .docx die je uit LimeOnIt exporteerde.",
  },
  heading: "BDB/BKE",
  intro:
    "Je dossier voor de BDB en de BKE. Het kader van je eigen hogeschool is de maat. Jij bepaalt wat erin staat en wanneer een criterium is aangetoond.",
  kinds: {
    analysis: "Analyse",
    feedback: "Feedback",
    "lesson-plan": "Lesvoorbereiding",
    "observation-notes": "Opname of observatie",
    other: "Overig",
    "test-material": "Toetsmateriaal",
  },
  listTitle: "Je dossiers",
  missingEvidence: "Nog geen bewijs voor: {items}",
  mode: {
    coach: "Alleen feedback: ik schrijf alles zelf",
    draft: "Feedback, en ook alinea's laten opstellen uit mijn eigen bewijs",
    legend: "Hoe wil je de coach gebruiken?",
    save: "Keuze opslaan",
  },
  nameLabel: "Naam",
  namePlaceholder: "Bijvoorbeeld: Mijn BDB 2026",
  open: "Openen",
  outcome: {
    addEvidence: "Bewijs toevoegen",
    addEvidenceTitle: "Bewijs toevoegen",
    chapterLabel: "Je tekst bij deze leeruitkomst",
    chapterTitle: "Hoofdstuk",
    chapterWords: "{n} woorden",
    chapterWordsLimit: "{n} woorden; het hele verslag mag {limit} woorden hebben",
    courseGone: "Deze cursus of toets bestaat niet meer. De momentopname blijft staan.",
    evidenceCriteria: "Hoort bij de criteria",
    evidenceEmpty: "Nog geen bewijs bij deze leeruitkomst.",
    evidenceKind: "Soort",
    evidencePending: "Volgt nog",
    evidenceText: "Tekst",
    evidenceTextHelp: "Nog geen tekst? Laat dit leeg; het bewijsstuk staat dan als Volgt nog.",
    evidenceTitle: "Bewijs",
    evidenceTitleLabel: "Titel",
    evidenceUpload: "Tekst uit een bestand halen (PDF of Word)",
    evidenceUploadFailed: "De tekst kon niet uit dit bestand worden gehaald.",
    evidenceUploadHelp: "Het bestand blijft op je computer; alleen de tekst komt in het veld.",
    fromCourse: "Uit cursus {course}, momentopname van {date}.",
    fromGoneCourse: "Uit een cursus die niet meer bestaat, momentopname van {date}.",
    openCourse: "Open de cursus",
    openSpots:
      "{n} open plekken in dit hoofdstuk, zoals [aanvullen: …]. Vul ze in voordat je inlevert.",
    openSpotsOne:
      "1 open plek in dit hoofdstuk, zoals [aanvullen: …]. Vul hem in voordat je inlevert.",
    refresh: "Opnieuw ophalen",
    refreshed: "Opnieuw opgehaald uit de cursus.",
    removeEvidence: "Bewijs verwijderen",
    removeEvidenceBody: "Dit bewijsstuk wordt uit het dossier verwijderd.",
    saveEvidence: "Bewijs opslaan",
    strongLevel: "Sterker: {text}",
    unlinkedTitle: "Nog niet gekoppeld bewijs",
  },
  outcomesTitle: "Leeruitkomsten",
  part: {
    draft: "Concept: nog {n} open plekken.",
    draftOne: "Concept: nog 1 open plek.",
    final: "Apart inleveren:",
    label: "{outcome} apart inleveren",
    pdf: "PDF",
    pdfDraft: "PDF (concept)",
    word: "Word",
    wordDraft: "Word (concept)",
  },
  progressSummary: "{shown} van {total} criteria aangetoond",
  proofread: {
    better: "Voorstel",
    done: "De voorstellen staan klaar.",
    doneNone: "Geen voorstellen: de proeflezer vond niets wat beter moet.",
    empty: "Geen open voorstellen.",
    failed: "De proeflezer gaf geen bruikbaar antwoord. Probeer het over een moment opnieuw.",
    intro:
      "De proeflezer kijkt naar taal en vorm van je hoofdstuk: spelling, zinsbouw, ik-vorm, herhaling en APA-notatie. Elk voorstel neem je zelf over of niet; de inhoud beoordeelt de coach.",
    issue: {
      apa: "APA",
      consistency: "Consistentie",
      grammar: "Zinsbouw",
      person: "Ik-vorm",
      repetition: "Herhaling",
      spelling: "Spelling",
      style: "Stijl",
    },
    now: "Nu",
    pending: "De proeflezer leest je hoofdstuk. Dit duurt meestal een halve minuut.",
    readAt: "Proefgelezen op {date} met {model}.",
    rerun: "Opnieuw proeflezen",
    run: "Lees proef",
    skip: "Negeren",
    skipLabel: "Voorstel {n} negeren",
    skipped: "Voorstel genegeerd.",
    take: "Overnemen",
    takeLabel: "Voorstel {n} overnemen",
    taken: "Overgenomen in je hoofdstuk.",
    title: "Proeflezen",
  },
  provisionalNotice:
    "Voorlopig kader: de AI beoordeelt op het landelijke startpunt, niet op het formulier van je hogeschool.",
  referenceAdd: "Bron toevoegen",
  referenceLabel: "Bron (APA)",
  referenceRemove: "Bron verwijderen",
  referencesEmpty: "Nog geen bronnen.",
  referencesTitle: "Literatuur",
  suggest: {
    done: "Bij het criterium gezet.",
    inCourses: "bij {courses}",
    intro:
      "Eerder gemaakt werk dat bij dit criterium past. Vink aan wat je als bewijs wilt gebruiken.",
    submit: "Zet bij criterium {n}",
    title: "Dit heb je misschien al",
  },
  toastAddedToDossier: "Toegevoegd aan het dossier. Koppel het daar aan een criterium.",
  toastConfirmed: "Kader bevestigd.",
  toastDeleted: "Dossier verwijderd.",
  toastSaved: "Opgeslagen.",
  tools: {
    chapterTitle: "Denkhulp bij het schrijven",
    course: "Gebruik je cursus",
    courseHow:
      "Zet je toetsmatrijs of dekkingsmatrix als bewijs in je dossier: open de cursus en kies “Gebruik als bewijs in BDB/BKE”.",
    how: {
      "arcs-reactor":
        "Beschrijf waar de motivatie van je studenten hapert en krijg concrete ingrepen volgens het ARCS-model.",
      "authentic-assessment":
        "Ontwerp een praktijkgerichte toets met een analytische rubric. Toets en rubric laten je toetsontwerp zien.",
      "bloom-by-design":
        "Kies een digitaal middel dat past bij je leerdoelen, en onderbouw die keuze.",
      "cognitive-architect":
        "Herontwerp een opdracht tot een AI-leeractiviteit volgens zes leerprincipes. Zo laat je zien hoe je studenten zelf laat denken.",
      contextualization:
        "Analyseer of je leerdoelen, werkvormen en toetsing op elkaar aansluiten. De analyse laat zien hoe je onderwijs in het geheel past.",
      "dialogic-encounters":
        "Verken in een gesprek met een leertheoreticus hoe je je keuzes theoretisch onderbouwt.",
      differentiation:
        "Maak van één opdracht drie varianten voor verschillende beginsituaties, met hetzelfde leerdoel. Zo laat je zien hoe je met verschillen omgaat.",
      "forum-autograder":
        "Beoordeel een online discussie op sociale, cognitieve en onderwijsaanwezigheid. Zo laat je zien hoe je de interactie begeleidt.",
      "guided-reflection":
        "Ontwerp je les vanuit de leeruitkomsten (Backward Design). Het lesontwerp laat je voorbereiding zien.",
      "lesson-plan":
        "Laat een concept-lesopzet maken met een tijdsplan dat past bij de les. De lesopzet laat je voorbereiding zien.",
      "peer-tutoring": "Beoordeel een bron kritisch voordat je hem in je hoofdstuk gebruikt.",
      "rubric-builder":
        "Bouw een analytische rubric met niveaus per criterium. De rubric laat zien hoe je beoordeelt.",
      "socratic-partner":
        "Laat je met vragen uitdagen om je eigen ontwikkeling scherp onder woorden te brengen.",
      "stage-assessment":
        "Laat een concept-beoordeling van studentwerk maken tegen je eigen nakijkmodel. Jij beslist; jouw definitieve beoordeling is het bewijs.",
      "test-analysis":
        "Laat de uitslag van een toets per vraag uitleggen. De analyse laat zien hoe je je toetsen verbetert.",
      "test-items":
        "Schrijf toetsvragen met een toetsmatrijs die passen bij je leeruitkomsten. Vragen en matrijs laten je toetsontwerp zien.",
    },
    open: "Open {tool}",
    saveHow: "Klik na het maken op “Zet bij dit criterium”. Dan staat het hier als bewijs.",
    thinkHow: "Een gesprek helpt je denken, maar is geen bewijs en geen bron.",
    title: "Hulp uit LimeOnIt",
  },
  trackBdb: "BDB (basiskwalificatie didactische bekwaamheid)",
  trackBke: "BKE (basiskwalificatie examinering)",
  tracksLegend: "Waar werk je aan?",
  updated: "Bijgewerkt {date}",
  words: "{n} woorden",
};
