/** A lesson or test card in a design: duplicate it, switch it off, copy it to another design. */
export const courseCards = {
  activate: "Zet weer op actief",
  activated: "{title} telt weer mee.",
  copy: {
    done: "Gekopieerd naar {target}.",
    errors: {
      invalid: "Kies voor elke leeruitkomst wat ermee gebeurt.",
      limit: "In {target} past dit niet meer: het zit vol met leeruitkomsten, lessen of toetsen.",
      notAccepted:
        "{target} kan deze kaart niet bevatten: een losse les heeft geen toets, een losse toets geen les, en elk maar één kaart.",
      notFound: "Dat ontwerp of die kaart is er niet (meer), of je mag er niets aan veranderen.",
    },
    heading: "Kopiëren naar een ander ontwerp",
    hint: "Er komt een kopie bij, zonder gekoppeld materiaal. Deze kaart blijft hier staan.",
    intro:
      "Deze kaart hoort bij leeruitkomsten die {target} niet precies zo heeft. Koppel elke leeruitkomst aan een van {target}, of voeg hem daar toe als nieuwe.",
    legend: "Leeruitkomsten in {target}",
    newOutcome: "Voeg toe als nieuwe leeruitkomst",
    none: "Je hebt nog geen ander ontwerp waar deze kaart in past.",
    outcome: "{outcome} gaat naar",
    submit: "Kopiëren",
    target: "Naar ontwerp",
  },
  copyTitle: "{title} (kopie)",
  deactivate: "Zet op niet actief",
  deactivated: "{title} staat op niet actief en telt nergens meer mee.",
  duplicate: "Dupliceren",
  duplicated: "Er staat een kopie van {title} naast.",
  errors: {
    limit: "Er passen geen lessen of toetsen meer bij dit ontwerp.",
    single:
      "Een losse les of losse toets heeft één kaart. Kopieer hem naar een workshop of cursus.",
  },
  inactive: "Niet actief",
  inactiveHint:
    "Telt niet mee in de controle, de voortgang, de studielast, Deze week, de kalender en de modulehandleiding.",
  shared: {
    intro: "Neem een les of toets over in een eigen ontwerp. Het origineel blijft van je collega.",
    title: "Lessen en toetsen",
  },
};
