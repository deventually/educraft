/** The list of designs: a course, workshop, single lesson or single test (design routes, part 4). */
export const designs = {
  archive: "Archiveren",
  archived: {
    intro:
      "Ontwerpen die je niet meer geeft. Ze staan niet in je lijst, op Start of in de tools, maar zijn niet weg: je kunt ze openen, terugzetten of verwijderen.",
    title: "Archief ({count})",
  },
  archivedNotice: {
    body: "Het staat niet in je lijst, op Start of in de tools. Je kunt het wel openen en aanpassen.",
    title: "Dit ontwerp staat in het archief",
  },
  copyName: "{name} (kopie)",
  duplicate: "Dupliceren",
  errorNotAllowed:
    "Alleen de eigenaar of een mede-eigenaar kan dit ontwerp dupliceren of archiveren.",
  filter: {
    all: "Alle ({count})",
    label: "Toon",
    none: "Je hebt geen {size} in je lijst.",
    sizes: {
      course: "Cursussen ({count})",
      lesson: "Lessen ({count})",
      test: "Toetsen ({count})",
      workshop: "Workshops ({count})",
    },
    sizesPlain: {
      course: "cursussen",
      lesson: "losse lessen",
      test: "losse toetsen",
      workshop: "workshops",
    },
  },
  restore: "Terugzetten",
  sizes: {
    course: "Cursus",
    lesson: "Losse les",
    test: "Losse toets",
    workshop: "Workshop",
  },
  toastArchived: "Gearchiveerd. Je vindt het onderaan bij Archief.",
  toastDuplicated: "Kopie gemaakt: {name}.",
  toastRestored: "Teruggezet in je ontwerpen.",
};
