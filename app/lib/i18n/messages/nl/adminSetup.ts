/** Beheer → Overzicht en inrichten: the next setup step, the setup list and the key numbers. */
export const adminSetup = {
  allDone: {
    body: "Alle vaste stappen zijn klaar. Nieuwe collega's, teams en opleidingen voeg je op hun eigen pagina toe.",
    title: "Klaar met inrichten",
  },
  heading: "Inrichten in zes stappen",
  intro:
    "Richt de instelling in van boven naar beneden. Een stap is klaar zodra hij gedaan is; de optionele stappen sla je over als je instelling geen faculteiten heeft.",
  list: "Inrichten",
  numbers: {
    divisions: { one: "faculteit", other: "faculteiten" },
    heading: "In cijfers",
    programmes: { one: "opleiding", other: "opleidingen" },
    teams: { one: "team", other: "teams" },
    users: { one: "gebruiker", other: "gebruikers" },
  },
  progress: "{done} van {total} vaste stappen klaar",
  status: {
    done: "Klaar",
    next: "Nu aan de beurt",
    optional: "Optioneel",
    todo: "Nog te doen",
  },
  steps: {
    divisions: {
      action: "Naar Faculteiten en opleidingen",
      body: "Eén per faculteit. Opleidingen en teams zet je er later onder.",
      title: "Maak de faculteiten aan",
    },
    kind: {
      action: "Naar Faculteiten en opleidingen",
      body: "Bijvoorbeeld faculteit, college of vestiging: de laag tussen de instelling en haar opleidingen.",
      title: "Kies het woord voor de laag onder de instelling",
    },
    link: {
      action: "Naar Teams",
      body: "Open een team en klik op Opleiding toevoegen. Een teamleider kan dat ook zelf voor zijn eigen team.",
      title: "Koppel elk team aan zijn opleidingen",
    },
    people: {
      action: "Naar Gebruikers",
      body: "Maak accounts of uitnodigingslinks voor de docenten.",
      title: "Nodig collega's uit",
    },
    programmes: {
      action: "Naar Faculteiten en opleidingen",
      body: "Klik bij een faculteit op Nieuwe opleiding. Voltijd, deeltijd en duaal elk apart. Een team koppel je later.",
      title: "Maak de opleidingen aan",
    },
    teams: {
      action: "Naar Teams",
      body: "Een team per opleiding of per module, met een teamleider. Elk team heeft minstens één lid.",
      title: "Maak teams en zet collega's erin",
    },
  },
};
