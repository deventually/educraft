import { describe, expect, it } from "vitest";
import type { ComponentType } from "react";
import { render, screen, within } from "@testing-library/react";
import { axe } from "vitest-axe";
import { createRoutesStub } from "react-router";
import PortfolioOverview from "~/routes/portfolio.$id";
import { emptyDossier } from "~/lib/portfolio/schema";
import { criterionBlocks, todayItems } from "~/lib/portfolio/today";
import { readinessCheck, readinessSummary } from "~/lib/portfolio/readiness";
import { openSpots } from "~/lib/portfolio/openSpots";
import { dayPlan } from "~/lib/portfolio/plan";
import * as edit from "~/lib/portfolio/edit";
import type { DossierData } from "~/lib/portfolio/types";
import { C1, C2, LU, sampleDossier } from "../portfolio/fixtures";

/** BDB/BKE steps 3 and 6: "Je dossier" with Vandaag, and "Inleveren" with only what is open. */
const axeOpts = { rules: { "color-contrast": { enabled: false } } };
const ID = "dossier-1";

// biome-ignore lint/suspicious/noExplicitAny: route components take framework-typed props
function renderRoute(Component: ComponentType<any>, loaderData: unknown, tab?: string) {
  const Stub = createRoutesStub([
    { path: "/", Component: () => <Component loaderData={loaderData} /> },
  ]);
  return render(<Stub initialEntries={[tab ? `/?tab=${tab}` : "/"]} />);
}

function data(d: DossierData = sampleDossier()) {
  const readiness = readinessCheck(d);
  return {
    id: ID,
    name: "Mijn BDB",
    framework: d.framework,
    todayItems: todayItems(d),
    blocks: Object.fromEntries(d.framework.outcomes.map((o) => [o.id, criterionBlocks(d, o)])),
    words: { [LU]: 6 },
    evidenceCount: d.evidence.length,
    references: d.references,
    chapters: d.chapters.map(({ outcomeId, text }) => ({ outcomeId, text })),
    coachMode: d.coachMode,
    grill: [],
    aiUsed: false,
    aiRequired: false,
    practise: `/portfolio/${ID}/rehearsal`,
    readiness,
    readinessOpen: readinessSummary(readiness).open,
    dossierReview: [],
    canReviewAll: false,
    openSpots: openSpots(d).length,
    partOpenSpots: { [LU]: 0 },
    plan: dayPlan(d, "2026-11-12"),
    today: "2026-11-12",
  };
}

const confirmed = () => edit.confirmFramework(sampleDossier(), 1);

describe("Je dossier: Vandaag", () => {
  it("shows one next step with its time, and leads there", async () => {
    const { container } = renderRoute(PortfolioOverview, data());
    const today = screen.getByRole("region", { name: "Bevestig je kader" });
    expect(within(today).getByText("Vandaag · ongeveer 10 minuten")).toBeInTheDocument();
    expect(within(today).getByRole("link", { name: "Naar je kader" })).toHaveAttribute(
      "href",
      `/portfolio/${ID}/framework`,
    );
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("offers two others under Liever iets anders doen", async () => {
    const d = edit.writeChapter(confirmed(), LU, "Mijn les had [aanvullen: hoeveel] studenten.");
    const { container } = renderRoute(PortfolioOverview, data(d));
    const today = screen.getByRole("region", { name: "Vul 1 open plek in" });
    expect(within(today).getByRole("link", { name: /Naar je tekst/ })).toHaveAttribute(
      "href",
      `/portfolio/${ID}/outcome/${LU}#chapter-title`,
    );
    const others = within(today).getByText("Liever iets anders doen?").closest("details")!;
    expect(others).not.toHaveAttribute("open");
    const items = within(others).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent("Laat de coach meelezen · 2 min");
    expect(
      within(others).getByRole("link", {
        name: "Naar de stapel: Leg op de stapel: Opname van de les",
      }),
    ).toHaveAttribute("href", `/portfolio/${ID}/evidence`);
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("has no route panel, milestones or day plan in view any more", () => {
    renderRoute(PortfolioOverview, data(confirmed()));
    expect(screen.queryByRole("progressbar")).toBeNull();
    expect(screen.queryByRole("list", { name: "Stappen van je dossier" })).toBeNull();
    // The day plan is one fold away, under More.
    const more = screen.getByText("Meer: alles wat je zelden nodig hebt").closest("details")!;
    expect(more).not.toHaveAttribute("open");
    expect(within(more).getByRole("region", { name: "Dagplan" })).toBeInTheDocument();
  });
});

describe("Je dossier: the learning outcomes", () => {
  it("one row per outcome to its worksheet, with a block per criterion and the same in words", async () => {
    const { container } = renderRoute(PortfolioOverview, data(confirmed()));
    const list = screen.getByRole("region", { name: "Je leeruitkomsten" });
    const row = within(list).getByRole("link", { name: /LU1 Doceren/ });
    expect(row).toHaveAttribute("href", `/portfolio/${ID}/outcome/${LU}`);
    expect(row).toHaveTextContent("1 van 2 aangetoond · 6 woorden");
    expect(row).toHaveTextContent("1 jij vindt het aangetoond, 1 leeg");
    expect(within(list).getByText("Eén blokje per criterium:")).toBeInTheDocument();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("shows the pile and handing in as two places", () => {
    renderRoute(PortfolioOverview, data(confirmed()));
    const pile = screen.getByRole("region", { name: "De stapel" });
    expect(within(pile).getByText("1 stuk bewijs.")).toBeInTheDocument();
    expect(within(pile).getByRole("link", { name: "Naar de stapel" })).toHaveAttribute(
      "href",
      `/portfolio/${ID}/evidence`,
    );
    const finish = screen.getByRole("region", { name: "Inleveren" });
    expect(within(finish).getByText(/nog open/)).toBeInTheDocument();
    expect(within(finish).getByRole("link", { name: "Bekijk wat nog moet" })).toHaveAttribute(
      "href",
      `/portfolio/${ID}?tab=finish`,
    );
  });

  it("keeps the rarely needed under More: framework, how the coach is used, Grill me, export per outcome", async () => {
    const d = confirmed();
    d.framework = { ...d.framework, national: true, provisional: true };
    const { container } = renderRoute(PortfolioOverview, data(d));
    const more = screen.getByText("Meer: alles wat je zelden nodig hebt").closest("details")!;
    expect(within(more).getByText(/Voorlopig kader, bevestigd op/)).toBeInTheDocument();
    expect(within(more).getByRole("radio", { name: /Alleen feedback/ })).toBeChecked();
    expect(
      within(more).getByRole("link", { name: "Grill me over het hele dossier" }),
    ).toHaveAttribute("href", `/portfolio/${ID}?tab=write`);
    const lu1 = within(more).getByRole("group", { name: "LU1 Doceren apart inleveren" });
    expect(within(lu1).getByRole("link", { name: "Word" })).toHaveAttribute(
      "href",
      `/portfolio/${ID}/export?lu=${LU}`,
    );
    expect(within(more).getByRole("link", { name: /Handleiding/ })).toHaveAttribute(
      "href",
      "/help/bdb-bke",
    );
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("has two tabs: Je dossier and Inleveren", async () => {
    const { container } = renderRoute(PortfolioOverview, data(confirmed()));
    const nav = screen.getByRole("navigation", { name: "Onderdelen van je dossier" });
    expect(
      within(nav)
        .getAllByRole("link")
        .map((a) => a.textContent),
    ).toEqual(["Je dossier", "Inleveren"]);
    expect(within(nav).getByRole("link", { name: "Inleveren" })).toHaveAttribute(
      "href",
      `/portfolio/${ID}?tab=finish`,
    );
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("works for an empty dossier", async () => {
    const { container } = renderRoute(PortfolioOverview, data(emptyDossier(["bdb"])));
    expect(screen.getByRole("region", { name: "Bevestig je kader" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Je leeruitkomsten" })).toBeNull();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });
});

describe("Inleveren: only what is still open", () => {
  it("shows the open points, with what is in order folded away", async () => {
    let d = confirmed();
    d = edit.setStatus(d, C2, "shown");
    d.evidence[0]!.criterionIds = [C1, C2];
    const { container } = renderRoute(PortfolioOverview, data(d), "finish");
    expect(screen.getByText(/Je ziet alleen wat nog open staat/)).toBeInTheDocument();
    const check = screen.getByRole("region", { name: "Klaar om in te leveren?" });
    const fold = within(check)
      .getByText(/dingen? (zijn|is) in orde/)
      .closest("details")!;
    expect(fold).not.toHaveAttribute("open");
    expect(within(fold).getAllByRole("listitem").length).toBeGreaterThan(0);
    const openList = within(check).getAllByRole("list")[0]!;
    expect(fold.contains(openList)).toBe(false);
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("then practising the final interview and the download", () => {
    renderRoute(PortfolioOverview, data(confirmed()), "finish");
    const practise = screen.getByRole("region", { name: "Oefen je eindgesprek" });
    expect(
      within(practise).getByRole("link", { name: "Oefen je eindgesprek met een proefassessment" }),
    ).toHaveAttribute("href", `/portfolio/${ID}/rehearsal`);
    const download = screen.getByRole("region", { name: "Download je dossier" });
    expect(within(download).getByRole("form", { name: "Exporteren" })).toBeInTheDocument();
    // Word and back is one fold away; the references stay in view ("Los op" lands there).
    const word = screen.getByText("Verder in Word, en weer terug").closest("details")!;
    expect(within(word).getByRole("heading", { name: "Terughalen uit Word" })).toBeInTheDocument();
    expect(screen.getByLabelText("Bron (APA)").closest("details")).toBeNull();
  });
});

/**
 * The new design "Helder" (stuk 10): Vandaag as a dark block with a lime button, the outcome of
 * today's step marked "Vandaag" in words as well as in lime, and the criterion blocks told apart
 * by more than colour (an outline, a striped fill, a solid fill, ink).
 */
describe("Je dossier in the Helder design", () => {
  const spots = () =>
    edit.writeChapter(confirmed(), LU, "Mijn les had [aanvullen: hoeveel] studenten.");

  it("draws Vandaag as a dark block with the next step as a lime button", async () => {
    const { container } = renderRoute(PortfolioOverview, data(spots()));
    const today = screen.getByRole("region", { name: "Vul 1 open plek in" });
    expect(today.className).toContain("bg-slate-900");
    expect(within(today).getByText("Vandaag · ongeveer 5 minuten").className).toContain(
      "text-lime",
    );
    const go = within(today).getByRole("link", { name: "Naar je tekst" });
    expect(go.className).toContain("bg-lime");
    expect(go.className).toContain("text-lime-ink");
    // A dark block needs a focus ring that shows on ink.
    expect(go.className).toContain("focus-visible:outline-lime");
    const summary = within(today).getByText("Liever iets anders doen?");
    expect(summary.className).toContain("focus-visible:outline-lime");
    for (const link of within(today).getAllByRole("link")) {
      expect(link.className).toContain("focus-visible:outline-lime");
    }
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("marks the outcome of today's step with Vandaag, in words and not only in lime", async () => {
    const { container } = renderRoute(PortfolioOverview, data(spots()));
    const list = screen.getByRole("region", { name: "Je leeruitkomsten" });
    const row = within(list).getByRole("link", { name: /LU1 Doceren/ });
    expect(row).toHaveAccessibleName(/^LU1 Doceren Vandaag/);
    expect(within(row).getByText("Vandaag").className).toContain("bg-lime");
    expect(within(row).getByText("LU1").className).toContain("bg-lime");
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("marks no outcome when today's step belongs to none", () => {
    renderRoute(PortfolioOverview, data());
    const list = screen.getByRole("region", { name: "Je leeruitkomsten" });
    expect(within(list).queryByText("Vandaag")).toBeNull();
    expect(within(list).getByText("LU1").className).toContain("bg-slate-900");
  });

  it("tells the four kinds of block apart by shape and fill, each edge at 3:1", () => {
    renderRoute(PortfolioOverview, data(confirmed()));
    const legend = screen.getByText("Eén blokje per criterium:").parentElement!;
    const swatch = (label: string) =>
      within(legend).getByText(label).querySelector("span")!.className;
    const kinds = ["leeg", "bewijs of tekst", "coach ziet het", "jij vindt het aangetoond"];
    expect(new Set(kinds.map(swatch)).size).toBe(4);
    // Empty is only an edge, started is striped: both edges in slate-400 (3:1 on white).
    expect(swatch("leeg")).toContain("border-slate-400");
    expect(swatch("bewijs of tekst")).toContain("border-slate-400");
    expect(swatch("bewijs of tekst")).toContain("repeating-linear-gradient");
    expect(swatch("coach ziet het")).toContain("bg-lime-deep");
    expect(swatch("jij vindt het aangetoond")).toContain("bg-violet-600");
  });

  it("shows the pile and handing in as cards with a button-shaped link and a warning chip", () => {
    renderRoute(PortfolioOverview, data(confirmed()));
    const finish = screen.getByRole("region", { name: "Inleveren" });
    expect(within(finish).getByText(/nog open/).className).toContain("bg-amber-50");
    expect(within(finish).getByRole("link", { name: "Bekijk wat nog moet" }).className).toContain(
      "rounded-full",
    );
  });

  it("folds More away in a card whose whole bar opens it, with a chevron that turns", () => {
    renderRoute(PortfolioOverview, data(confirmed()));
    const summary = screen.getByText("Meer: alles wat je zelden nodig hebt").closest("summary")!;
    expect(summary.closest("details")!.className).toContain("rounded-[22px]");
    expect(summary.className).toContain("min-h-14");
    const chevron = summary.querySelector("svg")!;
    expect(chevron).toHaveAttribute("aria-hidden", "true");
    // The turn is motion: only when the reader allows it.
    expect(chevron.getAttribute("class")).toContain("motion-safe:transition-transform");
  });
});
