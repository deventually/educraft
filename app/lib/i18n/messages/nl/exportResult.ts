/** Exporting a result (brief P30). */
export const exportResult = {
  button: "Exporteer",
  download: "Download als {format}",
  excelFailed: "Het Excel-bestand kon niet worden gemaakt. Probeer het opnieuw.",
  formats: {
    docx: "Word (.docx)",
    md: "Markdown (.md)",
    pptx: "PowerPoint (.pptx)",
    xlsx: "Excel (.xlsx)",
  },
  intro: "Zo ziet het bestand eruit.",
  loading: "Voorbeeld laden…",
  newTab: "(opent in een nieuw tabblad)",
  preview: "Voorbeeld van de export",
  print: "Print of bewaar als PDF",
  printHint: 'Kies in het printvenster "Opslaan als PDF" om een PDF te maken.',
  slides: {
    intro:
      "Op de dia's staan het leerdoel, de stappen per fase en het terugkomen. Wat voor jou bedoeld is, staat in de sprekersnotities.",
    next: "Volgende dia",
    notes: "Sprekersnotities",
    position: "Dia {n} van {total}",
    preview: "Voorbeeld van de dia's",
    previous: "Vorige dia",
  },
  statements: {
    add: "Zet de stellingen van de les erbij ({n}), elk op een eigen dia",
    method: "Werkvorm: {name}",
  },
  templates: {
    choose: "PowerPoint-sjabloon",
    current: "Huidig sjabloon",
    delete: "Verwijder sjabloon {name}",
    deleted: "Sjabloon verwijderd.",
    errors: {
      macros: "Dit bestand bevat macro's. Bewaar het als .pptx of .potx zonder macro's.",
      noFile: "Kies eerst een bestand.",
      noLayout:
        'In dit sjabloon staat geen indeling met een titel en een tekstvak, zoals "Titel en inhoud".',
      notPowerPoint: "Dit is geen PowerPoint-bestand. Kies een .pptx of .potx.",
      tooLarge: "Dit bestand is te groot. Een sjabloon mag hooguit 10 MB zijn.",
      wrongType: "Kies een bestand dat eindigt op .pptx of .potx.",
    },
    field: "Sjabloon (.pptx of .potx, max. 10 MB)",
    heading: "PowerPoint-sjabloon",
    headingSchool: "PowerPoint-sjabloon van de school",
    introOwn:
      "Upload het PowerPoint-sjabloon van je school. Bij het exporteren van dia's kies je of LimeOnIt dit sjabloon gebruikt: je dia's krijgen dan de titeldia en de indeling \"Titel en inhoud\" van het sjabloon, met het logo, de kleuren en de letters. Wat niet in het tekstvak past, gaat verder op een volgende dia; de letters worden nooit kleiner.",
    introSchool:
      "Upload het PowerPoint-sjabloon van de school. Elke docent kan het kiezen bij het exporteren van dia's; wie geen eigen of teamsjabloon heeft, krijgt het vanzelf. De dia's krijgen de titeldia en de indeling \"Titel en inhoud\" van het sjabloon, met het logo, de kleuren en de letters.",
    introTeam:
      "Upload een PowerPoint-sjabloon voor dit team. Elk teamlid kan het kiezen bij het exporteren van dia's.",
    own: "Mijn sjabloon: {name}",
    saved: "Sjabloon {name} bewaard.",
    school: "Van de school: {name}",
    standard: "LimeOnIt (standaard)",
    team: "{team}: {name}",
    upload: "Sjabloon uploaden",
  },
};
