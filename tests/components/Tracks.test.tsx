import { describe, expect, it } from "vitest";
import type { ComponentType } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { axe } from "vitest-axe";
import { createRoutesStub } from "react-router";
import TrackList from "~/routes/tracks._index";
import TrackPage from "~/routes/tracks.$id";
import { TrackBar } from "~/components/tracks/TrackBar";
import { SupervisionBlock } from "~/components/tracks/SupervisionBlock";
import { ResultActions } from "~/components/ResultActions";
import { SecondAssessorPanel } from "~/components/tracks/SecondAssessorPanel";
import { VisitsPanel } from "~/components/tracks/VisitsPanel";
import { OnStagePanel } from "~/components/tracks/OnStagePanel";
import { CloseTrack } from "~/components/tracks/CloseTrack";

const axeOpts = { rules: { "color-contrast": { enabled: false } } };

// biome-ignore lint/suspicious/noExplicitAny: route components take framework-typed props
function renderRoute(Component: ComponentType<any>, loaderData: unknown) {
  const Stub = createRoutesStub([
    { path: "/", Component: () => <Component loaderData={loaderData} /> },
  ]);
  return render(<Stub initialEntries={["/"]} />);
}

function renderWithRouter(ui: React.ReactNode) {
  const Stub = createRoutesStub([{ path: "/", Component: () => <>{ui}</> }]);
  return render(<Stub initialEntries={["/"]} />);
}

const listData = (tracks = [] as unknown[]) => ({
  tracks,
  courses: [{ id: "c1", name: "Stage jaar 3" }],
  models: [
    { id: "m1", name: "Stageplan HBO-i", documentTypes: ["stageplan"] },
    { id: "m2", name: "Scriptiemodel", documentTypes: ["afstudeerscriptie"] },
  ],
});

const row = {
  id: "t1",
  code: "S-0423",
  kind: "internship",
  next: { milestone: "drafts", due: "2027-01-15" },
  resolved: 2,
  total: 6,
  closedAt: null,
};

describe("the track list", () => {
  it("asks for a code without a name, a kind, a course and a model, and passes axe", async () => {
    const { container } = renderRoute(TrackList, listData());
    expect(screen.getByRole("heading", { level: 1, name: "Mijn begeleiding" })).toBeTruthy();
    const code = screen.getByLabelText("Code van de student");
    expect(code.getAttribute("aria-describedby")).toBeTruthy();
    expect(screen.getByText(/gebruik geen naam/i)).toBeTruthy();
    expect(screen.getByRole("group", { name: "Soort traject" })).toBeTruthy();
    // P38.8: the way of working is in the help.
    expect(screen.getByRole("link", { name: "Hoe werkt een traject?" }).getAttribute("href")).toBe(
      "/help/supervision-track",
    );
    expect(screen.getByLabelText("Cursus (optioneel)")).toBeTruthy();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("offers only the models that fit the chosen kind", () => {
    renderRoute(TrackList, listData());
    const model = screen.getByLabelText("Beoordelingsmodel (optioneel)");
    expect(within(model).queryByText("Stageplan HBO-i")).toBeTruthy();
    expect(within(model).queryByText("Scriptiemodel")).toBeNull();
    fireEvent.click(screen.getByLabelText("Afstuderen"));
    expect(within(model).queryByText("Scriptiemodel")).toBeTruthy();
    expect(within(model).queryByText("Stageplan HBO-i")).toBeNull();
  });

  it("lists a track with its code, kind, progress and next milestone, and passes axe", async () => {
    const { container } = renderRoute(TrackList, listData([row]));
    const link = screen.getByRole("link", { name: "S-0423" });
    expect(link.getAttribute("href")).toBe("/tracks/t1");
    expect(screen.getByText(/Stage · 2 van 6 mijlpalen/)).toBeTruthy();
    expect(screen.getByText(/Volgende: Concepten/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Nu wissen: S-0423" })).toBeTruthy();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });
});

const pageData = (milestone = "visits", closedAt: Date | null = null) => ({
  milestone,
  rubrics: [],
  rubricsOn: true,
  retentionDays: 90,
  track: {
    id: "t1",
    code: "S-0423",
    kind: "internship",
    courseName: "Stage jaar 3",
    modelName: "Stageplan HBO-i",
    criteria: "C1 Probleemstelling\nC2 Aanpak",
    closedAt,
    purgeAfter: null,
  },
  data: {
    status: { start: "done" },
    deadlines: { visits: "2027-01-10" },
    visits: [] as string[],
    onstage: [] as { criterion: string; text: string }[],
  },
  models: [] as { id: string; displayName: string }[],
  rounds: [
    {
      id: "r1",
      milestone: "start",
      round: 1,
      feedback: { text: "**Sterk:** de aanleiding." },
      createdAt: new Date("2026-11-12T10:00:00Z"),
    },
  ],
});

describe("a track: one route with milestones", () => {
  it("the header names the track, what it is linked to, that it keeps only a code, and the help", async () => {
    const { container } = renderRoute(TrackPage, pageData());
    expect(screen.getByRole("heading", { level: 1, name: "Traject S-0423" })).toBeTruthy();
    expect(screen.getByText("Stage")).toBeTruthy();
    expect(screen.getByText("Cursus: Stage jaar 3")).toBeTruthy();
    expect(screen.getByText("Beoordelingsmodel: Stageplan HBO-i")).toBeTruthy();
    expect(screen.getByText("Alleen een code, nooit een naam")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Hoe werkt een traject?" }).getAttribute("href")).toBe(
      "/help/supervision-track",
    );
    expect(screen.getByRole("link", { name: /Alle trajecten/ }).getAttribute("href")).toBe(
      "/tracks",
    );
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("the next step stands on top, with its hand-in date and the way to its first tool", () => {
    renderRoute(TrackPage, pageData());
    const next = screen.getByRole("region", {
      name: /^Volgende · inleveren 10 jan 2027 Bezoeken$/,
    });
    expect(within(next).getByText("Volgende · inleveren 10 jan 2027")).toBeTruthy();
    expect(
      within(next)
        .getByRole("link", { name: /Bezoek voorbereiden/ })
        .getAttribute("href"),
    ).toBe("/tools/visit-prep?track=t1&milestone=visits");
  });

  it("the route lists every milestone with its stand in words, not only in colour", () => {
    renderRoute(TrackPage, pageData("final"));
    const route = screen.getByRole("navigation", { name: "Mijlpalen van het traject" });
    expect(within(route).getByText("1 van 6 mijlpalen klaar")).toBeTruthy();
    const items = within(route).getAllByRole("link");
    expect(items).toHaveLength(7);
    expect(items[0]?.textContent).toMatch(/Start.*Klaar/);
    expect(items[1]?.textContent).toMatch(/Bezoeken.*Nu · inleveren 10 jan 2027/);
    expect(items[4]?.textContent).toMatch(/Tweede beoordelaar.*Optioneel/);
    expect(items[1]?.getAttribute("href")).toBe("/tracks/t1?tab=visits");
    // The milestone on screen is the current page; the next step is said as "Nu".
    expect(items[3]?.getAttribute("aria-current")).toBe("page");
    expect(items.filter((a) => a.getAttribute("aria-current"))).toHaveLength(1);
  });

  it("the open milestone: where it is in the route, what to do, its tools, stand and date; axe", async () => {
    const { container } = renderRoute(TrackPage, pageData("start"));
    const panel = screen.getByRole("region", { name: "Start" });
    expect(within(panel).getByText("Mijlpaal 1 van 7")).toBeTruthy();
    expect(within(panel).getByText(/Toets het plan van aanpak/)).toBeTruthy();
    expect(
      within(panel)
        .getByRole("link", { name: /Plan van aanpak toetsen/ })
        .getAttribute("href"),
    ).toBe("/tools/stage-assessment?track=t1&milestone=start");
    const stand = within(panel).getByRole("group", { name: "Stand van deze mijlpaal" });
    expect((within(stand).getByLabelText("Klaar") as HTMLInputElement).checked).toBe(true);
    expect(within(panel).getByLabelText("Inleverdatum (optioneel)")).toBeTruthy();
    expect(within(panel).getByRole("button", { name: "Bewaren" })).toBeTruthy();
    expect(within(panel).getByRole("heading", { name: "Ronde 1" })).toBeTruthy();
    // Feedback is Markdown, rendered safely.
    expect(within(panel).getByText("Sterk:").tagName).toBe("STRONG");
    expect(within(panel).getByText(/OnStage blijft de officiële plek/)).toBeTruthy();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("a milestone without a tool has no tool button", () => {
    renderRoute(TrackPage, pageData("onstage"));
    const panel = screen.getByRole("region", { name: "Klaar voor OnStage" });
    expect(within(panel).queryByRole("link", { name: /toetsen|beoordelen/ })).toBeNull();
    expect(within(panel).getByText("Nog geen rondes bij deze mijlpaal.")).toBeTruthy();
  });

  it("the drafts: a full assessment through Studentwerk beoordelen; axe", async () => {
    const { container } = renderRoute(TrackPage, pageData("drafts"));
    const panel = screen.getByRole("region", { name: "Concepten" });
    expect(
      within(panel)
        .getByRole("link", { name: /Concept beoordelen/ })
        .getAttribute("href"),
    ).toBe("/tools/stage-assessment?track=t1&milestone=drafts");
    expect(screen.queryByRole("textbox", { name: /nieuwe versie/ })).toBeNull();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("a closed track says so, has no next step and no tools; axe", async () => {
    const { container } = renderRoute(
      TrackPage,
      pageData("onstage", new Date("2027-03-01T10:00:00Z")),
    );
    expect(screen.getByText("Afgerond")).toBeTruthy();
    expect(screen.queryByText(/^Volgende/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Traject afronden" })).toBeNull();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("when every milestone is resolved, the top says so and points to closing", () => {
    const data = pageData("start");
    data.data.status = Object.fromEntries(
      ["start", "visits", "drafts", "final", "final-interview", "onstage"].map((id) => [
        id,
        "done",
      ]),
    ) as typeof data.data.status;
    renderRoute(TrackPage, data);
    expect(screen.getByText(/Alle mijlpalen zijn klaar/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Naar Klaar voor OnStage" }).getAttribute("href")).toBe(
      "/tracks/t1?tab=onstage",
    );
  });
});

describe("TrackBar and keeping a result in a track", () => {
  const forTrack = {
    trackId: "t1",
    code: "S-0423",
    milestone: "start" as const,
    feedbackHistory: "",
    criteria: "",
    weakPoints: "",
  };

  it("the bar says which track and milestone the work is for, and passes axe", async () => {
    const { container } = renderWithRouter(<TrackBar {...forTrack} />);
    expect(screen.getByRole("complementary", { name: "Traject" })).toBeTruthy();
    expect(screen.getByText(/S-0423 · Start/)).toBeTruthy();
    expect(screen.getByRole("link", { name: /Terug naar het traject/ }).getAttribute("href")).toBe(
      "/tracks/t1?tab=start",
    );
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("under a saved result one button keeps the feedback in the track", async () => {
    const { container } = renderWithRouter(
      <ResultActions
        generationId="g1"
        courseId=""
        nextTools={[]}
        linkTargets={[]}
        dossiers={[]}
        forTrack={forTrack}
      />,
    );
    expect(screen.getByRole("button", { name: "Bewaar de feedback in S-0423" })).toBeTruthy();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });
});

describe("Mijn begeleiding on Start", () => {
  it("lists the open tracks with their next step and links to all, and passes axe", async () => {
    const { container } = renderWithRouter(
      <SupervisionBlock
        tracks={[{ id: "t1", code: "S-0423", next: { milestone: "start", due: "2027-01-15" } }]}
      />,
    );
    expect(screen.getByRole("heading", { name: "Mijn begeleiding" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "S-0423" }).getAttribute("href")).toBe("/tracks/t1");
    expect(screen.getByText(/Start · inleveren 15 jan/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Alle trajecten" }).getAttribute("href")).toBe(
      "/tracks",
    );
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });
});

describe("SecondAssessorPanel (P38.5)", () => {
  const rubrics = [
    {
      id: "r1",
      name: "Stage HBO",
      criteria: [
        {
          id: "c1",
          title: "Analyse",
          levels: [
            { id: "l1", label: "Onvoldoende" },
            { id: "l2", label: "Goed" },
          ],
        },
      ],
    },
  ];

  it("asks both levels per criterion of the chosen rubric, and passes axe", async () => {
    const { container } = renderWithRouter(<SecondAssessorPanel rubrics={rubrics} rubricsOn />);
    const group = screen.getByRole("group", { name: "Analyse" });
    expect(within(group).getByLabelText("Jouw niveau")).toBeTruthy();
    expect(within(group).getByLabelText("Niveau van de tweede beoordelaar")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Vergelijk en bewaar" })).toBeTruthy();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("without Hulpmiddelen, says it is off instead of linking to a page that is not there", () => {
    renderWithRouter(<SecondAssessorPanel rubrics={[]} rubricsOn={false} />);
    expect(screen.getByText(/Hulpmiddelen staat voor jou uit/)).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Naar je rubrics" })).toBeNull();
  });

  it("without a rubric, says where to make one", () => {
    renderWithRouter(<SecondAssessorPanel rubrics={[]} rubricsOn />);
    expect(screen.getByText(/nog geen rubric/i)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Naar je rubrics" }).getAttribute("href")).toBe(
      "/utilities/rubric",
    );
    expect(screen.queryByRole("button", { name: "Vergelijk en bewaar" })).toBeNull();
  });
});

describe("VisitsPanel (P38.6)", () => {
  it("lists the visit dates and records a new one with a labelled date, and passes axe", async () => {
    const { container } = renderWithRouter(<VisitsPanel visits={["2027-01-12"]} />);
    expect(screen.getByText(/Bezoek op/)).toBeTruthy();
    expect(screen.getByLabelText("Datum van het bezoek")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Bezoek vastleggen" })).toBeTruthy();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("says when there was no visit yet", () => {
    renderWithRouter(<VisitsPanel visits={[]} />);
    expect(screen.getByText("Nog geen bezoek vastgelegd.")).toBeTruthy();
  });
});

describe("OnStagePanel (P38.7)", () => {
  const rounds = [
    {
      milestone: "final",
      round: 1,
      feedback: {
        text: "### C1 Probleemstelling\nSterk: de aanleiding.\n### C2 Aanpak\nVerbeter de deelvragen.",
      },
    },
  ];

  it("gives per criterion a draft from the final assessment, a copy button and the intro; axe", async () => {
    const { container } = renderWithRouter(
      <OnStagePanel criteria={"C1 Probleemstelling\nC2 Aanpak"} confirmed={[]} rounds={rounds} />,
    );
    expect(
      screen.getByText("Plak dit in OnStage, controleer het en onderteken daar."),
    ).toBeTruthy();
    const c1 = screen.getByLabelText("C1 Probleemstelling") as HTMLTextAreaElement;
    expect(c1.value).toBe("Sterk: de aanleiding.");
    expect(screen.getByRole("button", { name: "Kopieer: C2 Aanpak" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Bevestig de teksten" })).toBeTruthy();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("a confirmed text wins over the draft and says so", () => {
    renderWithRouter(
      <OnStagePanel
        criteria={"C1 Probleemstelling"}
        confirmed={[{ criterion: "C1 Probleemstelling", text: "Definitief." }]}
        rounds={rounds}
      />,
    );
    expect((screen.getByLabelText("C1 Probleemstelling") as HTMLTextAreaElement).value).toBe(
      "Definitief.",
    );
    expect(screen.getByText("Bevestigd")).toBeTruthy();
  });

  it("without a model, says to link one", () => {
    renderWithRouter(<OnStagePanel criteria="" confirmed={[]} rounds={[]} />);
    expect(screen.getByText(/Koppel een beoordelingsmodel/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Bevestig de teksten" })).toBeNull();
  });
});

describe("CloseTrack (P38.7)", () => {
  const base = { id: "t1", code: "S-0423", closedAt: null, purgeAfter: null };

  it("an open track: the retention, the Word download with its note, and the close button; axe", async () => {
    const { container } = renderWithRouter(
      <CloseTrack track={base} retentionDays={90} rounds={[]} onstage={[]} />,
    );
    expect(screen.getByRole("heading", { name: "Afronden" })).toBeTruthy();
    expect(screen.getByText(/nog 90 dagen/)).toBeTruthy();
    expect(screen.getByText(/jouw verantwoordelijkheid/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Download als Word" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Traject afronden" })).toBeTruthy();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("a closed track says when it is wiped and has no close button", () => {
    renderWithRouter(
      <CloseTrack
        track={{
          ...base,
          closedAt: new Date("2027-03-01T10:00:00Z"),
          purgeAfter: new Date("2027-05-30T10:00:00Z"),
        }}
        retentionDays={90}
        rounds={[]}
        onstage={[]}
      />,
    );
    expect(screen.getByText(/wordt gewist op 30 mei 2027/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Traject afronden" })).toBeNull();
    expect(screen.getByRole("button", { name: "Download als Word" })).toBeTruthy();
  });
});
