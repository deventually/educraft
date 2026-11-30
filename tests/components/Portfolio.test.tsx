import { describe, it, expect } from "vitest";
import type { ComponentType } from "react";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { axe } from "vitest-axe";
import { createRoutesStub } from "react-router";
import PortfolioList from "~/routes/portfolio._index";
import PortfolioOverview from "~/routes/portfolio.$id";
import PortfolioFramework from "~/routes/portfolio.$id.framework";
import PortfolioOutcome from "~/routes/portfolio.$id.outcome.$outcomeId";
import { outcomeProgress } from "~/lib/portfolio/progress";
import { emptyDossier } from "~/lib/portfolio/schema";
import { dossierRoute } from "~/lib/portfolio/route";
import { criterionThreads } from "~/lib/portfolio/thread";
import type { CoachReview } from "~/lib/portfolio/types";
import { readinessCheck } from "~/lib/portfolio/readiness";
import { requirementChecklist } from "~/lib/portfolio/requirements";
import { openSpots } from "~/lib/portfolio/openSpots";
import { dossierPart } from "~/lib/portfolio/dossierPart";
import { dayPlan } from "~/lib/portfolio/plan";
import * as edit from "~/lib/portfolio/edit";
import { sampleDossier, LU, C1, C2, EV } from "../portfolio/fixtures";

const axeOpts = { rules: { "color-contrast": { enabled: false } } };

// createRoutesStub doesn't inject loaderData in library mode; pass it through a wrapper.
// biome-ignore lint/suspicious/noExplicitAny: route components take framework-typed props
function renderRoute(Component: ComponentType<any>, loaderData: unknown, tab?: string) {
  const Stub = createRoutesStub([
    { path: "/", Component: () => <Component loaderData={loaderData} /> },
  ]);
  return render(<Stub initialEntries={[tab ? `/?tab=${tab}` : "/"]} />);
}

const ID = "dossier-1";

function overviewData(d = sampleDossier()) {
  return {
    id: ID,
    name: "Mijn BDB",
    framework: d.framework,
    progress: outcomeProgress(d),
    route: dossierRoute(d),
    references: d.references,
    chapters: d.chapters.map(({ outcomeId, text }) => ({ outcomeId, text })),
    coachMode: d.coachMode,
    aiUsed: d.aiLog.length > 0,
    aiRequired: !!d.framework.requirements.aiDisclosureRequired,
    nextTools: [] as { slug: string; name: string }[],
    nextCriterion: undefined as string | undefined,
    practise: `/portfolio/${ID}/rehearsal`,
    readiness: readinessCheck(d),
    dossierReview: [] as unknown[],
    canReviewAll: false,
    openSpots: openSpots(d).length,
    partOpenSpots: Object.fromEntries(
      d.framework.outcomes.map((o) => {
        const part = dossierPart(d, o.id);
        return [o.id, part ? openSpots(part).length : 0];
      }),
    ),
    plan: dayPlan(d, "2026-11-12"),
    today: "2026-11-12",
  };
}

function outcomeData(d = sampleDossier()) {
  const outcome = d.framework.outcomes[0];
  return {
    id: ID,
    name: "Mijn BDB",
    outcome,
    threads: criterionThreads(d, outcome!),
    evidence: d.evidence,
    unlinked: [],
    chapter: d.chapters[0]!.text,
    maxWords: 100,
    evidenceFull: false,
    confirmed: true,
    coachMode: "coach",
    showDraftNotice: false,

    stored: undefined as unknown,
    proofread: undefined as unknown,
    toolHints: {} as Record<string, { slug: string; name: string }[]>,
    chapterTools: [] as { slug: string; name: string }[],
    courseHints: [] as string[],
    required: requirementChecklist(d, LU),
    snapshotCourses: {} as Record<string, string | null>,
    suggestions: {} as Record<
      string,
      { generationId: string; toolName: string; createdAt: number; courses: string[] }[]
    >,
  };
}

describe("Portfolio list", () => {
  it("offers a create form with BDB and BKE and a guided empty state", async () => {
    const { container } = renderRoute(PortfolioList, { dossiers: [] });
    expect(screen.getByRole("heading", { level: 1, name: "BDB/BKE" })).toBeInTheDocument();
    expect(screen.getByLabelText("Naam")).toBeRequired();
    expect(screen.getByRole("checkbox", { name: /BDB/ })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: /BKE/ })).not.toBeChecked();
    expect(screen.getByRole("heading", { level: 2, name: "Nog geen dossier" })).toBeVisible();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("lists dossiers with progress as text", async () => {
    const { container } = renderRoute(PortfolioList, {
      dossiers: [
        { id: ID, name: "Mijn BDB", tracks: ["bdb"], shown: 1, total: 2, updatedAt: new Date(0) },
      ],
    });
    expect(screen.getByRole("link", { name: "Mijn BDB" })).toHaveAttribute(
      "href",
      `/portfolio/${ID}`,
    );
    expect(screen.getByText(/1 van 2 criteria aangetoond/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Verwijderen: Mijn BDB" })).toBeInTheDocument();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });
});

describe("Portfolio overview", () => {
  it("shows one next step, progress per outcome and missing evidence", async () => {
    const { container } = renderRoute(PortfolioOverview, overviewData());
    expect(screen.getByRole("heading", { name: "Volgende stap: Kader" })).toBeInTheDocument();
    const list = screen.getByRole("region", { name: "Leeruitkomsten" });
    expect(within(list).getByRole("link", { name: "LU1 Doceren" })).toHaveAttribute(
      "href",
      `/portfolio/${ID}/outcome/${LU}`,
    );
    expect(screen.getByText(/1 van 2 criteria aangetoond/)).toBeInTheDocument();
    expect(screen.getByText(/Nog geen bewijs voor: Opname van de les/)).toBeInTheDocument();
    // The old "Aandachtspunten" block is gone: "Klaar om in te leveren?" names it (P29.1).
    expect(screen.queryByRole("heading", { name: "Aandachtspunten" })).toBeNull();
    expect(screen.getByRole("radio", { name: /Alleen feedback/ })).toBeChecked();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("finishes on its own tab: references and the export", () => {
    renderRoute(PortfolioOverview, overviewData(), "finish");
    expect(screen.getByLabelText("Bron (APA)")).toBeInTheDocument();
    const exportButton = screen.getByRole("button", { name: "Download als Word-bestand" });
    expect(exportButton.closest("form")).toHaveAttribute("action", `/portfolio/${ID}/export`);
    // No AI used yet: no disclosure checkbox.
    expect(screen.queryByRole("checkbox", { name: /verantwoording/ })).toBeNull();
  });

  it("says when the framework is only provisional (BDB/BKE plan, PR 3)", () => {
    const d = sampleDossier();
    d.framework = { ...d.framework, national: true, provisional: true, confirmedAt: 1 };
    renderRoute(PortfolioOverview, overviewData(d));
    expect(screen.getByText(/Voorlopig kader, bevestigd op/)).toBeInTheDocument();
  });
});

describe("Portfolio progress (guided route)", () => {
  /** Confirmed: C1 has evidence and is shown, C2 has neither. */
  const confirmed = () => edit.confirmFramework(sampleDossier(), 1);

  it("shows the steps with a bar, and leads to the outcome at its next milestone", async () => {
    const { container } = renderRoute(PortfolioOverview, overviewData(confirmed()));
    const bar = screen.getByRole("progressbar");
    expect(bar).toHaveAttribute("aria-valuenow", "1");
    expect(bar).toHaveAttribute("aria-valuemax", "3");
    expect(screen.getByText("1 van 3 stappen klaar")).toBeInTheDocument();
    const steps = screen.getByRole("list", { name: "Stappen van je dossier" });
    expect(within(steps).getAllByRole("listitem")).toHaveLength(3);
    expect(within(steps).getByRole("link", { name: "Kader" })).toHaveAttribute(
      "href",
      `/portfolio/${ID}/framework`,
    );
    expect(within(steps).getByText("2 van 4 bewijspunten klaar")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Volgende stap: LU1 Doceren" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Naar LU1 Doceren" })).toHaveAttribute(
      "href",
      `/portfolio/${ID}/outcome/${LU}?tab=evidence#evidence-title`,
    );
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("shows the day plan and the hours left per outcome", () => {
    renderRoute(PortfolioOverview, overviewData(confirmed()));
    expect(screen.getByRole("region", { name: "Dagplan" })).toBeInTheDocument();
    const list = screen.getByRole("region", { name: "Leeruitkomsten" });
    // Evidence 2 × 15, coach 20 and the mark 5 minutes: about an hour.
    expect(within(list).getByText(/Nog ongeveer 1 uur/)).toBeInTheDocument();
  });

  it("links the guide to the step you are at", () => {
    renderRoute(PortfolioOverview, overviewData(confirmed()));
    expect(
      screen.getByRole("link", { name: "Uitleg bij deze stap in de handleiding" }),
    ).toHaveAttribute("href", "/help/bdb-bke#stap-2-verzamel-wat-je-al-hebt");
  });

  it("leads to finishing and the interview practice once every outcome is done", async () => {
    let d = confirmed();
    d.evidence[0]!.criterionIds = [C1, C2];
    d.evidence[0]!.requirements = [{ outcomeId: LU, line: "Opname van de les" }];
    // One point still blocks handing in: the chapter is over the word limit.
    d.framework.requirements.maxWords = 3;
    d = edit.setStatus(d, C2, "shown");
    const { container } = renderRoute(PortfolioOverview, overviewData(d));
    expect(screen.getByRole("heading", { name: "Volgende stap: Afronden" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Naar Afronden" }).getAttribute("href")).toMatch(
      /#readiness$/,
    );
    expect(
      screen.getByRole("link", { name: "Oefen je eindgesprek met een proefassessment" }),
    ).toHaveAttribute("href", `/portfolio/${ID}/rehearsal`);
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("opens a learning outcome on its worksheet: the chapter beside the criteria", async () => {
    const { container } = renderRoute(PortfolioOutcome, outcomeData(confirmed()));
    expect(screen.getByLabelText("Je tekst bij deze leeruitkomst")).toBeInTheDocument();
    const rail = screen.getByRole("region", { name: "Door de bril van je assessor" });
    expect(within(rail).getByText("1 van 2 aangetoond")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Mijlpalen van deze leeruitkomst" })).toBeNull();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("says what the outcome is about above the worksheet, not inside the chapter", () => {
    renderRoute(PortfolioOutcome, {
      ...outcomeData(confirmed()),
      anchor: { kind: "module" as const, gone: true, query: {} },
    });
    const about = screen.getByRole("heading", { level: 2, name: "Waar gaat dit over?" });
    const chapter = screen.getByRole("region", { name: "Hoofdstuk" });
    expect(chapter.contains(about)).toBe(false);
  });
});

describe("Portfolio evidence suggestions", () => {
  it("offers earlier work per criterion with checkboxes, nothing ticked", async () => {
    const data = {
      ...outcomeData(),
      suggestions: {
        [C2]: [
          {
            generationId: "g1",
            toolName: "Les voorbereiden",
            createdAt: Date.UTC(2026, 10, 1),
            courses: ["Statistiek 1"],
          },
        ],
      },
    };
    const { container } = renderRoute(PortfolioOutcome, data, "evidence");
    const group = screen.getByRole("group", { name: /Dit heb je misschien al/ });
    const box = screen.getByRole("checkbox", { name: /Les voorbereiden.*bij Statistiek 1/ });
    expect(box).not.toBeChecked();
    expect(box).toHaveAttribute("name", "generationIds");
    expect(group.closest("form")?.querySelector('input[name="criterionId"]')).toHaveValue(C2);
    expect(screen.getByRole("button", { name: "Zet bij criterium 2" })).toBeInTheDocument();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("shows nothing without suggestions", () => {
    renderRoute(PortfolioOutcome, outcomeData(), "evidence");
    expect(screen.queryByText("Dit heb je misschien al")).toBeNull();
  });
});

describe("Portfolio framework", () => {
  it("offers the public starting point for an empty framework", async () => {
    const d = emptyDossier(["bdb"]);
    const { container } = renderRoute(PortfolioFramework, {
      id: ID,
      name: "Mijn BDB",
      framework: d.framework,
    });
    expect(screen.getByRole("button", { name: "Startpunt gebruiken" })).toBeInTheDocument();
    // Nothing to confirm yet.
    expect(screen.getByRole("button", { name: "Kader bevestigen" })).toBeDisabled();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("makes every outcome and criterion editable and the framework confirmable", async () => {
    const d = sampleDossier();
    const { container } = renderRoute(PortfolioFramework, {
      id: ID,
      name: "Mijn BDB",
      framework: d.framework,
    });
    expect(screen.queryByRole("button", { name: "Startpunt gebruiken" })).toBeNull();
    expect(screen.getByLabelText("Hogeschool")).toHaveValue("Hogeschool X");
    expect(screen.getByLabelText("Maximaal aantal woorden")).toHaveValue("100");
    expect(screen.getByLabelText("Criterium 2")).toHaveValue(
      "De les sluit aan bij de beginsituatie.",
    );
    expect(screen.getByLabelText("Verplicht bewijs (één per regel)")).toHaveValue(
      "Feedback van de werkplekbegeleider\nOpname van de les",
    );
    expect(screen.getByRole("button", { name: "Kader bevestigen" })).toBeEnabled();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("offers to confirm the national starting point as provisional (BDB/BKE plan, PR 3)", async () => {
    const d = sampleDossier();
    const { container } = renderRoute(PortfolioFramework, {
      id: ID,
      name: "Mijn BDB",
      framework: { ...d.framework, national: true },
    });
    expect(screen.getByRole("button", { name: "Bevestig als voorlopig kader" })).toBeEnabled();
    expect(
      screen.getByText(/Wacht je nog op het formulier van je hogeschool\?/),
    ).toBeInTheDocument();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("offers no provisional confirmation for the institution's own form", () => {
    renderRoute(PortfolioFramework, {
      id: ID,
      name: "Mijn BDB",
      framework: sampleDossier().framework,
    });
    expect(screen.queryByRole("button", { name: "Bevestig als voorlopig kader" })).toBeNull();
  });

  it("says a provisional framework still needs the institution's form, and can confirm it", () => {
    const d = sampleDossier();
    renderRoute(PortfolioFramework, {
      id: ID,
      name: "Mijn BDB",
      framework: {
        ...d.framework,
        national: true,
        provisional: true,
        confirmedAt: Date.UTC(2026, 10, 7),
      },
    });
    expect(screen.getByText(/Voorlopig kader, bevestigd op/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Kader bevestigen" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Bevestig als voorlopig kader" })).toBeNull();
  });

  it("offers to read the form when nothing depends on the framework yet", async () => {
    const d = emptyDossier(["bdb"]);
    const { container } = renderRoute(PortfolioFramework, {
      id: ID,
      name: "Mijn BDB",
      framework: d.framework,
      canExtract: true,
    });
    expect(screen.getByLabelText("Tekst van het beoordelingsformulier")).toBeInTheDocument();
    expect(screen.getByLabelText(/Of kies het formulier/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Kader uit formulier halen" })).toBeInTheDocument();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("hides the form reader once the framework is in use", () => {
    const d = sampleDossier();
    renderRoute(PortfolioFramework, {
      id: ID,
      name: "Mijn BDB",
      framework: d.framework,
      canExtract: false,
    });
    expect(screen.queryByRole("button", { name: "Kader uit formulier halen" })).toBeNull();
  });

  it("marks a criterion that is not literally in the form", async () => {
    const d = sampleDossier();
    d.framework.outcomes[0]!.criteria[1]!.unverified = true;
    const { container } = renderRoute(PortfolioFramework, {
      id: ID,
      name: "Mijn BDB",
      framework: d.framework,
      canExtract: false,
    });
    const flags = screen.getAllByText(/Controleer dit/);
    // One on the criterion, one summary above the confirm button.
    expect(flags).toHaveLength(2);
    expect(screen.getByLabelText("Criterium 2")).toHaveAccessibleDescription(/Controleer dit/);
    expect(screen.getByLabelText("Criterium 1")).not.toHaveAccessibleDescription(/Controleer dit/);
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });
});

describe("Portfolio — which tool helps now", () => {
  it("names a tool and how to use it for a criterion that still needs evidence", async () => {
    const { container } = renderRoute(
      PortfolioOutcome,
      {
        ...outcomeData(),
        toolHints: { [C2]: [{ slug: "guided-reflection", name: "Les of cursus ontwerpen" }] },
      },
      "evidence",
    );
    const tool = screen.getByRole("link", { name: "Open Les of cursus ontwerpen" });
    // P27.2: the tool opens for this criterion, so its result can go straight back.
    expect(tool).toHaveAttribute("href", `/tools/guided-reflection?dossier=${ID}&criterion=${C2}`);
    expect(screen.getByText(/Backward Design/)).toBeInTheDocument();
    expect(screen.getAllByText(/Zet bij dit criterium/).length).toBe(1);
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("shows the outline from the form above the chapter on the worksheet", () => {
    const d = sampleDossier();
    d.framework.outcomes[0]!.outline = [{ id: "s1", title: "Beginsituatie", criterionIds: [C2] }];
    renderRoute(PortfolioOutcome, outcomeData(d));
    expect(screen.getByRole("region", { name: "Opzet uit je formulier" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 4, name: "Beginsituatie" })).toBeInTheDocument();
  });

  it("names a thinking aid for writing on the worksheet", () => {
    renderRoute(PortfolioOutcome, {
      ...outcomeData(),
      chapterTools: [{ slug: "dialogic-encounters", name: "Dialogic Encounters" }],
    });
    expect(screen.getByRole("link", { name: "Open Dialogic Encounters" })).toHaveAttribute(
      "href",
      "/tools/dialogic-encounters",
    );
    expect(screen.getByText(/geen bewijs en geen bron/)).toBeInTheDocument();
  });

  it("shows no tool help when nothing fits", () => {
    renderRoute(PortfolioOutcome, outcomeData(), "evidence");
    expect(screen.queryByText("Hulp uit LimeOnIt")).toBeNull();
    expect(screen.queryByText("Denkhulp bij het schrijven")).toBeNull();
  });

  it("puts the fitting tool under the next step of the overview", async () => {
    const { container } = renderRoute(PortfolioOverview, {
      ...overviewData(edit.confirmFramework(sampleDossier(), 1)),
      nextTools: [{ slug: "authentic-assessment", name: "Authentiek toetsen" }],
      nextCriterion: C2,
    });
    expect(
      screen.getByRole("link", { name: "Open Authentiek toetsen" }).getAttribute("href"),
    ).toMatch(/^\/tools\/authentic-assessment\?.*criterion=/);
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });
});

describe("Portfolio outcome page", () => {
  it("lets only the teacher mark a criterion as shown, with one tick per criterion", async () => {
    const { container } = renderRoute(PortfolioOutcome, outcomeData());
    expect(screen.getByRole("heading", { level: 1, name: "LU1 Doceren" })).toBeInTheDocument();
    expect(
      screen.getByRole("checkbox", { name: "Ik vind dit aangetoond: criterium 1" }),
    ).toBeChecked();
    expect(
      screen.getByRole("checkbox", { name: "Ik vind dit aangetoond: criterium 2" }),
    ).not.toBeChecked();
    expect(screen.queryByRole("button", { name: "Status opslaan" })).toBeNull();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("shows the evidence with its links and an add form", () => {
    renderRoute(PortfolioOutcome, outcomeData(), "evidence");
    expect(
      within(screen.getByRole("region", { name: "Bewijs" })).getByText(
        "Feedback werkplekbegeleider",
      ),
    ).toBeInTheDocument();
    const link = document.querySelector(`#ev-${EV}-title`) as HTMLInputElement;
    expect(link.value).toBe("Feedback werkplekbegeleider");
    expect(screen.getByRole("button", { name: "Bewijs toevoegen" })).toBeInTheDocument();
    expect(
      screen.getByLabelText("Tekst uit een bestand halen (PDF of Word)", {
        selector: "#new-evidence-text-file",
      }),
    ).toHaveAttribute("type", "file");
  });

  it("marks evidence without text as still to come (BDB/BKE plan, PR 3)", async () => {
    const d = sampleDossier();
    const evidence = [{ ...d.evidence[0], text: "" }];
    const { container } = renderRoute(PortfolioOutcome, { ...outcomeData(), evidence }, "evidence");
    expect(screen.getByText("Volgt nog")).toBeInTheDocument();
    expect(
      screen.getAllByText("Nog geen tekst? Laat dit leeg; het bewijsstuk staat dan als Volgt nog.")
        .length,
    ).toBeGreaterThan(0);
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("shows no Volgt nog for evidence with text", () => {
    renderRoute(PortfolioOutcome, outcomeData(), "evidence");
    expect(screen.queryByText("Volgt nog")).toBeNull();
  });

  it("counts the chapter's words as the teacher types", () => {
    renderRoute(PortfolioOutcome, outcomeData());
    const chapter = screen.getByLabelText("Je tekst bij deze leeruitkomst");
    expect(
      screen.getByText("6 woorden; het hele verslag mag 100 woorden hebben"),
    ).toBeInTheDocument();
    fireEvent.change(chapter, { target: { value: "Een twee drie." } });
    expect(
      screen.getByText("3 woorden; het hele verslag mag 100 woorden hebben"),
    ).toBeInTheDocument();
  });

  it("names beside the chapter the evidence it still lacks", () => {
    const required = [{ line: "Video van de les", linked: [] }];
    renderRoute(PortfolioOutcome, { ...outcomeData(), required });
    const region = screen.getByRole("region", { name: "Nog nodig als bewijs" });
    expect(within(region).getByText("Video van de les")).toBeInTheDocument();
    expect(within(region).getByRole("link", { name: "Bewijs toevoegen" })).toHaveAttribute(
      "href",
      expect.stringContaining("?tab=evidence#add-evidence-title"),
    );
  });

  it("counts the open spots in the chapter as the teacher types", async () => {
    const { container } = renderRoute(PortfolioOutcome, outcomeData());
    const chapter = screen.getByLabelText("Je tekst bij deze leeruitkomst");
    expect(screen.queryByText(/open plek/)).toBeNull();
    fireEvent.change(chapter, {
      target: { value: "Ik begon. [aanvullen: het effect] Daarna [aanvullen: de groep]." },
    });
    const note = screen.getByText(
      "2 open plekken in dit hoofdstuk, zoals [aanvullen: …]. Vul ze in voordat je inlevert.",
    );
    expect(chapter.getAttribute("aria-describedby")).toContain(note.id);
    fireEvent.change(chapter, { target: { value: "Ik begon. [aanvullen: het effect]" } });
    expect(
      screen.getByText(
        "1 open plek in dit hoofdstuk, zoals [aanvullen: …]. Vul hem in voordat je inlevert.",
      ),
    ).toBeInTheDocument();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
    fireEvent.change(chapter, { target: { value: "Klaar." } });
    expect(screen.queryByText(/open plek/)).toBeNull();
  });
});

describe("Portfolio overview — ready to hand in (P29.1)", () => {
  it("shows the check, and its summary above the export button as a link", async () => {
    const { container } = renderRoute(PortfolioOverview, overviewData(), "finish");
    expect(screen.getByRole("region", { name: "Klaar om in te leveren?" })).toBeInTheDocument();
    const exportForm = screen.getByRole("form", { name: "Exporteren" });
    expect(within(exportForm).getByRole("link", { name: /punten open/ })).toHaveAttribute(
      "href",
      "#readiness",
    );
    // Advice, not a gate: with no open spot left, the export button works.
    expect(
      within(exportForm).getByRole("button", { name: "Download als Word-bestand" }),
    ).toBeEnabled();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });
});

describe("Portfolio overview — no open spot in the handed-in work", () => {
  it("offers only a draft version while an open spot is left, and says why", async () => {
    const d = edit.writeChapter(sampleDossier(), LU, "Mijn les. [aanvullen: het effect]");
    const { container } = renderRoute(PortfolioOverview, overviewData(d), "finish");
    const exportForm = screen.getByRole("form", { name: "Exporteren" });
    expect(
      within(exportForm).getByText(/Er staat nog 1 open plek in je dossier/),
    ).toBeInTheDocument();
    expect(
      within(exportForm).queryByRole("button", { name: "Download als Word-bestand" }),
    ).toBeNull();
    const word = within(exportForm).getByRole("button", { name: "Conceptversie als Word" });
    expect(word).toHaveAttribute("name", "draft");
    expect(word).toHaveAttribute("value", "1");
    const pdf = within(exportForm).getByRole("button", { name: "Conceptversie als PDF" });
    expect(pdf).toHaveAttribute("formaction", `/portfolio/${ID}/print`);
    expect(pdf).toHaveAttribute("name", "draft");
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("offers the final version once every open spot is gone", () => {
    renderRoute(PortfolioOverview, overviewData(), "finish");
    const exportForm = screen.getByRole("form", { name: "Exporteren" });
    expect(
      within(exportForm).getByRole("button", { name: "Download als Word-bestand" }),
    ).toBeInTheDocument();
    expect(within(exportForm).getByRole("button", { name: "Bewaar als PDF" })).toHaveAttribute(
      "formaction",
      `/portfolio/${ID}/print`,
    );
    expect(within(exportForm).queryByText(/open plek/)).toBeNull();
  });
});

describe("Portfolio overview — each learning outcome on its own", () => {
  it("offers every outcome as its own Word and PDF, as a draft while it has an open spot", async () => {
    const d = sampleDossier();
    d.framework.outcomes.push({
      id: "lu-2",
      code: "LU2",
      title: "Toetsen",
      criteria: [],
      requiredEvidence: [],
    });
    const { container } = renderRoute(PortfolioOverview, overviewData(d));
    const lu1 = screen.getByRole("group", { name: "LU1 Doceren apart inleveren" });
    expect(within(lu1).getByRole("link", { name: "Word" })).toHaveAttribute(
      "href",
      `/portfolio/${ID}/export?lu=${LU}`,
    );
    expect(within(lu1).getByRole("link", { name: "PDF" })).toHaveAttribute(
      "href",
      `/portfolio/${ID}/print?lu=${LU}`,
    );
    const lu2 = screen.getByRole("group", { name: "LU2 Toetsen apart inleveren" });
    expect(within(lu2).getByText(/Concept: nog 1 open plek/)).toBeInTheDocument();
    expect(within(lu2).getByRole("link", { name: "Word (concept)" })).toHaveAttribute(
      "href",
      `/portfolio/${ID}/export?lu=lu-2&draft=1`,
    );
    expect(within(lu2).getByRole("link", { name: "PDF (concept)" })).toHaveAttribute(
      "href",
      `/portfolio/${ID}/print?lu=lu-2&draft=1`,
    );
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });
});

describe("Portfolio overview — AI disclosure in the export", () => {
  it("offers the disclosure once the coach was used, ticked when the form asks for it", async () => {
    const { container } = renderRoute(
      PortfolioOverview,
      {
        ...overviewData(),
        aiUsed: true,
        aiRequired: true,
      },
      "finish",
    );
    expect(
      screen.getByRole("checkbox", { name: /verantwoording van het AI-gebruik/ }),
    ).toBeChecked();
    expect(
      screen.getByText("Je formulier vraagt om een verantwoording van AI-gebruik."),
    ).toBeInTheDocument();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });
});

describe("Portfolio outcome page — coach", () => {
  const review = {
    at: Date.UTC(2026, 10, 4),
    model: "claude-sonnet-5-5",
    modelName: "Claude Sonnet 5.5",
    review: {
      overall: "Een helder begin; de beginsituatie ontbreekt nog.",
      criteria: [
        {
          criterionId: C1,
          verdict: "shown",
          quote: "Mijn les begon met een vraag.",
          strengthen: [],
          evidenceNeeded: [],
        },
        {
          criterionId: C2,
          verdict: "partial",
          quoteUnverified: true,
          gap: "Je noemt de beginsituatie niet.",
          strengthen: ["Beschrijf wat de studenten al wisten."],
          evidenceNeeded: ["Opname van de les"],
        },
      ],
    },
  };

  /** The page after the coach read the chapter: the review is stored and in every thread. */
  function reviewedData(provisional = false) {
    const d = sampleDossier();
    d.reviews = {
      [LU]: {
        at: review.at,
        model: review.model,
        ...(provisional ? { provisional: true as const } : {}),
        review: review.review as CoachReview,
      },
    };
    const stored = { at: review.at, modelName: review.modelName, overall: review.review.overall };
    return {
      ...outcomeData(d),
      provisional,
      stored: provisional ? { ...stored, provisional: true as const } : stored,
    };
  }

  it("says the coach reads only the language until the framework is confirmed", () => {
    renderRoute(PortfolioOutcome, { ...outcomeData(), confirmed: false });
    expect(screen.getByRole("button", { name: "Laat de coach meelezen" })).toBeEnabled();
    expect(screen.getByText(/alleen naar je taal/)).toBeInTheDocument();
  });

  it("runs on request and shows the advice per criterion, beside the teacher's own mark", async () => {
    const { container } = renderRoute(PortfolioOutcome, reviewedData());
    expect(screen.getByRole("button", { name: "Laat de coach opnieuw meelezen" })).toBeEnabled();
    const rail = screen.getByRole("region", { name: "Door de bril van je assessor" });
    expect(within(rail).getByText(/Beoordeeld op .* met Claude Sonnet 5.5/)).toBeInTheDocument();
    expect(within(rail).getByText("Aangetoond volgens de coach")).toBeInTheDocument();
    expect(within(rail).getByText("Deels aangetoond")).toBeInTheDocument();
    expect(within(rail).getByText(/niet letterlijk in je hoofdstuk/)).toBeInTheDocument();
    expect(within(rail).getByText("Beschrijf wat de studenten al wisten.")).toBeInTheDocument();
    // The coach advises; the tick stays the teacher's.
    expect(
      within(rail).getByRole("checkbox", { name: "Ik vind dit aangetoond: criterium 2" }),
    ).not.toBeChecked();
    expect(screen.queryByRole("button", { name: /Markeer als aangetoond/ })).toBeNull();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("labels the coach's verdicts on a provisional framework (BDB/BKE plan, PR 3)", async () => {
    const { container } = renderRoute(PortfolioOutcome, reviewedData(true));
    expect(
      screen.getByText(
        "Voorlopig kader: de AI beoordeelt op het landelijke startpunt, niet op het formulier van je hogeschool.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Op het landelijke startpunt \(voorlopig kader\)\./),
    ).toBeInTheDocument();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("shows no provisional label on the institution's own framework", () => {
    renderRoute(PortfolioOutcome, reviewedData());
    expect(screen.queryByText(/landelijke startpunt/)).toBeNull();
  });

  const guidedView = [
    {
      id: C1,
      title: "De les heeft een heldere structuur met inleiding, kern en afsluiting.",
      criterionIds: [C1],
      fromOutline: false,
      n: 1,
      covers: [1],
      questions: ["Hoe begon je de les?", "Hoe sloot je af?"],
      answers: ["", ""],
    },
    {
      id: C2,
      title: "De les sluit aan bij de beginsituatie.",
      criterionIds: [C2],
      fromOutline: false,
      n: 2,
      covers: [2],
      questions: [],
      answers: [],
    },
  ];

  it("shows the questions per section, inside the chapter form, without paragraph buttons in coaching mode", () => {
    renderRoute(PortfolioOutcome, { ...outcomeData(), guided: guidedView });
    const answer = screen.getByRole("textbox", { name: "Hoe begon je de les?" });
    // One form: saving the chapter keeps the answers typed beside it.
    expect(answer.closest("form")).toBe(
      screen.getByRole("textbox", { name: "Je tekst bij deze leeruitkomst" }).closest("form"),
    );
    expect(screen.queryByRole("button", { name: /Maak er een alinea van/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Stel een alinea op/ })).toBeNull();
  });

  it("in draft mode shows one neutral notice and a paragraph button per section with questions", async () => {
    const { container } = renderRoute(PortfolioOutcome, {
      ...outcomeData(),
      coachMode: "draft",
      showDraftNotice: true,
      guided: guidedView,
    });
    expect(screen.getByText(/eigen regels hebben voor AI-gebruik/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Begrepen" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Maak er een alinea van: Criterium 1" }),
    ).toHaveAttribute("value", `guideDraft:${C1}`);
    expect(screen.getByRole("button", { name: "Stel me vragen over Criterium 2" })).toHaveAttribute(
      "value",
      `guideQuestions:${C2}`,
    );
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });
});

describe("Portfolio outcome page — proofreading", () => {
  const proofread = {
    at: Date.UTC(2026, 10, 7),
    modelName: "Claude Sonnet 5.5",
    suggestions: [
      {
        index: 0,
        quote: "Mijn les begon met een vraag.",
        issue: "style",
        explanation: "Noem welke vraag.",
        suggestion: "Mijn les begon met een vraag over hun stage.",
      },
    ],
  };

  it("has one coach button that also reads the language, even before the framework is confirmed", () => {
    renderRoute(PortfolioOutcome, { ...outcomeData(), confirmed: false });
    expect(screen.queryByRole("button", { name: "Lees proef" })).toBeNull();
    const button = screen.getByRole("button", { name: "Laat de coach meelezen" });
    expect(button).toBeEnabled();
    expect(button.closest("form")?.querySelector("input[name=intent]")).toHaveAttribute(
      "value",
      "read",
    );
  });

  it("needs a saved chapter", () => {
    renderRoute(PortfolioOutcome, { ...outcomeData(), chapter: "" });
    expect(screen.getByRole("button", { name: "Laat de coach meelezen" })).toBeDisabled();
  });

  it("shows each proposal with the sentence now, the better one, and take over or ignore", async () => {
    const { container } = renderRoute(PortfolioOutcome, { ...outcomeData(), proofread });
    const region = screen.getByRole("region", { name: "Taal en vorm" });
    expect(
      within(region).getByText(/Taal nagekeken op .* met Claude Sonnet 5.5/),
    ).toBeInTheDocument();
    expect(within(region).getByText("Stijl")).toBeInTheDocument();
    expect(within(region).getByText("Mijn les begon met een vraag.")).toBeInTheDocument();
    expect(
      within(region).getByText("Mijn les begon met een vraag over hun stage."),
    ).toBeInTheDocument();
    const take = within(region).getByRole("button", { name: "Voorstel 1 overnemen" });
    expect(take).toHaveAttribute("value", "takeProofread");
    expect(take.closest("form")?.querySelector("input[name=index]")).toHaveAttribute("value", "0");
    expect(within(region).getByRole("button", { name: "Voorstel 1 negeren" })).toHaveAttribute(
      "value",
      "skipProofread",
    );
    expect(
      screen.getByRole("button", { name: "Laat de coach opnieuw meelezen" }),
    ).toBeInTheDocument();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("says so when no proposals are open", () => {
    renderRoute(PortfolioOutcome, {
      ...outcomeData(),
      proofread: { ...proofread, suggestions: [] },
    });
    expect(screen.getByText("Geen open voorstellen.")).toBeInTheDocument();
  });
});

describe("Portfolio overview — the whole dossier assessed", () => {
  it("offers one button that needs a confirmed framework and a chapter", () => {
    renderRoute(PortfolioOverview, overviewData(), "finish");
    const region = screen.getByRole("region", { name: "Het hele dossier laten beoordelen" });
    expect(
      within(region).getByRole("button", { name: "Beoordeel het hele dossier" }),
    ).toBeDisabled();
  });

  it("lists the verdicts per outcome, with a link to each chapter's assessment", async () => {
    const { container } = renderRoute(
      PortfolioOverview,
      {
        ...overviewData(),
        canReviewAll: true,
        dossierReview: [
          {
            outcomeId: LU,
            at: Date.UTC(2026, 10, 7),
            modelName: "Claude Sonnet 5.5",
            shown: 1,
            partial: 0,
            missing: 1,
            overall: "Helder begin.",
          },
        ],
      },
      "finish",
    );
    const region = screen.getByRole("region", { name: "Het hele dossier laten beoordelen" });
    const button = within(region).getByRole("button", {
      name: "Opnieuw het hele dossier beoordelen",
    });
    expect(button).toBeEnabled();
    expect(button.closest("form")?.querySelector("input[name=intent]")).toHaveAttribute(
      "value",
      "reviewAll",
    );
    expect(within(region).getByText("1 aangetoond · 0 deels · 1 nog niet")).toBeInTheDocument();
    expect(within(region).getByText("Helder begin.")).toBeInTheDocument();
    expect(within(region).queryByText(/Voorlopig kader/)).toBeNull();
    expect(
      within(region).getByRole("link", { name: "Bekijk de beoordeling van LU1 Doceren" }),
    ).toHaveAttribute("href", `/portfolio/${ID}/outcome/${LU}#coach-title`);
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });
});

describe("Portfolio overview — whole dossier on a provisional framework", () => {
  it("says a verdict was made on the national starting point", () => {
    renderRoute(
      PortfolioOverview,
      {
        ...overviewData(),
        canReviewAll: true,
        dossierReview: [
          {
            outcomeId: LU,
            at: Date.UTC(2026, 10, 7),
            modelName: "Claude Sonnet 5.5",
            provisional: true,
            shown: 0,
            partial: 1,
            missing: 1,
            overall: "",
          },
        ],
      },
      "finish",
    );
    const region = screen.getByRole("region", { name: "Het hele dossier laten beoordelen" });
    expect(within(region).getByText(/Voorlopig kader/)).toBeInTheDocument();
  });
});

describe("Portfolio outcome — a course snapshot as evidence (P26.4)", () => {
  function withSnapshot(courseName: string | null) {
    const d = sampleDossier();
    d.evidence[0]!.sourceCourse = {
      courseId: "c1",
      part: "outcomes-and-matrix",
      at: Date.UTC(2026, 10, 5),
    };
    return { ...outcomeData(d), snapshotCourses: { c1: courseName } };
  }

  it("names the course and the date, links to it and offers 'Opnieuw ophalen'", async () => {
    const { container } = renderRoute(PortfolioOutcome, withSnapshot("Databases"), "evidence");
    const summary = within(screen.getByRole("region", { name: "Bewijs" })).getByText(
      "Feedback werkplekbegeleider",
      { exact: false },
    );
    (summary.closest("details") as HTMLDetailsElement).open = true;
    expect(screen.getByText(/Uit cursus Databases, momentopname van 5 nov\.? 2026/)).toBeVisible();
    expect(screen.getByRole("link", { name: "Open de cursus" })).toHaveAttribute(
      "href",
      "/courses/c1",
    );
    const button = screen.getByRole("button", { name: /Opnieuw ophalen/ });
    const form = button.closest("form") as HTMLFormElement;
    expect(form.querySelector('input[name="intent"]')).toHaveValue("refreshCourseEvidence");
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("keeps the snapshot of a deleted course, without the button", () => {
    renderRoute(PortfolioOutcome, withSnapshot(null), "evidence");
    const summary = within(screen.getByRole("region", { name: "Bewijs" })).getByText(
      "Feedback werkplekbegeleider",
      { exact: false },
    );
    (summary.closest("details") as HTMLDetailsElement).open = true;
    expect(screen.getByText(/Uit een cursus die niet meer bestaat/)).toBeVisible();
    expect(screen.queryByRole("button", { name: /Opnieuw ophalen/ })).toBeNull();
  });

  it("points a blueprint criterion at the courses", () => {
    renderRoute(PortfolioOutcome, { ...outcomeData(), courseHints: [C2] }, "evidence");
    expect(screen.getByRole("link", { name: "Gebruik je cursus" })).toHaveAttribute(
      "href",
      "/courses",
    );
  });
});

describe("Portfolio overview — back from Word", () => {
  it("offers to bring an edited Word export back", () => {
    renderRoute(PortfolioOverview, overviewData(), "finish");
    expect(screen.getByRole("heading", { name: "Terughalen uit Word" })).toBeInTheDocument();
    expect(screen.getByLabelText("Word-bestand (.docx)")).toBeInTheDocument();
  });
});

describe("Portfolio tabs", () => {
  const confirmed = () => edit.confirmFramework(sampleDossier(), 1);

  it("opens the evidence tab with the form's required evidence as a checklist", async () => {
    const { container } = renderRoute(PortfolioOutcome, outcomeData(confirmed()), "evidence");
    const list = screen.getByRole("list", { name: "Verplicht bewijs" });
    expect(
      within(list)
        .getAllByRole("listitem")
        .map((li) => li.textContent),
    ).toEqual([
      expect.stringContaining("Controleren: Feedback van de werkplekbegeleider"),
      expect.stringContaining("Ontbreekt: Opname van de les"),
    ]);
    // "Nieuw bewijs toevoegen" jumps to the form on the same tab.
    expect(screen.getByRole("heading", { name: "Bewijs toevoegen" })).toHaveAttribute(
      "id",
      "add-evidence-title",
    );
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("splits a learning outcome into the worksheet and the evidence, each with its own address", async () => {
    const { container } = renderRoute(PortfolioOutcome, outcomeData(confirmed()));
    const nav = screen.getByRole("navigation", { name: "Onderdelen van deze leeruitkomst" });
    const links = within(nav).getAllByRole("link");
    expect(links.map((a) => a.textContent)).toEqual(["Werkblad", "Bewijs"]);
    expect(within(nav).getByRole("link", { name: "Werkblad" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(within(nav).getByRole("link", { name: "Bewijs" })).toHaveAttribute(
      "href",
      `/portfolio/${ID}/outcome/${LU}?tab=evidence`,
    );
    // The worksheet: the chapter beside what each criterion asks; adding evidence has its own tab.
    expect(screen.getByLabelText("Je tekst bij deze leeruitkomst")).toBeInTheDocument();
    expect(screen.getByText("Sterker: Ook per student.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Bewijs toevoegen" })).toBeNull();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("leads from the dossier to the worksheet for the chapter", () => {
    const d = confirmed();
    d.evidence[0]!.criterionIds = [C1, C2];
    d.evidence[0]!.requirements = [{ outcomeId: LU, line: "Opname van de les" }];
    d.chapters = [];
    renderRoute(PortfolioOverview, overviewData(d));
    expect(screen.getByRole("link", { name: "Naar LU1 Doceren" })).toHaveAttribute(
      "href",
      `/portfolio/${ID}/outcome/${LU}#chapter-title`,
    );
  });

  it("holds the evidence on its own tab, and the chapter with the criteria on the worksheet", async () => {
    const evidence = renderRoute(PortfolioOutcome, outcomeData(), "evidence");
    expect(screen.getByRole("button", { name: "Bewijs toevoegen" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Je tekst bij deze leeruitkomst")).toBeNull();
    expect(screen.queryByRole("region", { name: "Door de bril van je assessor" })).toBeNull();
    expect((await axe(evidence.container, axeOpts)).violations).toEqual([]);
    evidence.unmount();

    const worksheet = renderRoute(PortfolioOutcome, outcomeData());
    expect(screen.getByLabelText("Je tekst bij deze leeruitkomst")).toBeInTheDocument();
    // The places other pages link to: the chapter, the coach and each criterion's tick.
    expect(document.getElementById("chapter-title")).not.toBeNull();
    expect(document.getElementById("coach-title")).not.toBeNull();
    expect(document.getElementById("status-title")).not.toBeNull();
    expect(document.getElementById(`status-${C2}`)).toHaveAttribute("type", "checkbox");
    expect(screen.queryByRole("button", { name: "Bewijs toevoegen" })).toBeNull();
    expect((await axe(worksheet.container, axeOpts)).violations).toEqual([]);
  });

  it("splits the dossier into an overview, writing and finishing", async () => {
    const { container } = renderRoute(PortfolioOverview, overviewData(confirmed()));
    const nav = screen.getByRole("navigation", { name: "Onderdelen van je dossier" });
    expect(
      within(nav)
        .getAllByRole("link")
        .map((a) => a.textContent),
    ).toEqual(["Overzicht", "Schrijven", "Afronden"]);
    expect(within(nav).getByRole("link", { name: "Afronden" })).toHaveAttribute(
      "href",
      `/portfolio/${ID}?tab=finish`,
    );
    expect(screen.queryByRole("heading", { name: "Klaar om in te leveren?" })).toBeNull();
    expect(screen.getByRole("region", { name: "Leeruitkomsten" })).toBeInTheDocument();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("puts the check, the export and the references on Afronden", async () => {
    const { container } = renderRoute(PortfolioOverview, overviewData(confirmed()), "finish");
    expect(screen.getByRole("heading", { name: "Klaar om in te leveren?" })).toBeInTheDocument();
    expect(screen.getByLabelText("Bron (APA)")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Leeruitkomsten" })).toBeNull();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });
});
