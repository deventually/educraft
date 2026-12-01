import { describe, expect, it } from "vitest";
import type { ComponentType } from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "vitest-axe";
import { createRoutesStub } from "react-router";
import PortfolioStart from "~/routes/portfolio.$id.start";
import { OutcomeAnchor } from "~/components/portfolio/AnchorForm";
import { anchorOptions } from "~/lib/portfolio/anchors";
import { emptyDossier } from "~/lib/portfolio/schema";
import type { StartStep } from "~/lib/portfolio/start";
import { dayPlan } from "~/lib/portfolio/plan";
import { C2, sampleDossier } from "../portfolio/fixtures";

const axeOpts = { rules: { "color-contrast": { enabled: false } } };
const ID = "dossier-1";

// biome-ignore lint/suspicious/noExplicitAny: route components take framework-typed props
function renderAt(Component: ComponentType<any>, loaderData: unknown, url: string) {
  const Stub = createRoutesStub([
    { path: "/", Component: () => <Component loaderData={loaderData} /> },
  ]);
  return render(<Stub initialEntries={[url]} />);
}

const course = {
  id: "c1",
  name: "Databases",
  options: anchorOptions({
    id: "c1",
    data: {
      activities: [{ id: "les-1", title: "Normaliseren", kind: "lesson", outcomeIds: [] }],
      assessments: [{ id: "toets-1", title: "Eindtoets", kind: "summative", coverage: [] }],
    },
  }),
};

function startData(step: StartStep, d = sampleDossier()) {
  return {
    id: ID,
    name: "Mijn BDB",
    step,
    tracks: d.tracks,
    framework: d.framework,
    canExtract: true,
    coachMode: d.coachMode,
    deadline: d.deadline,
    daysLeft: d.deadline ? 9 : undefined,
    hoursPerDay: d.hoursPerDay,
    plan: dayPlan(d, "2026-11-12"),
    today: "2026-11-12",
  };
}

const renderStep = (step: StartStep, d?: ReturnType<typeof sampleDossier>) =>
  renderAt(PortfolioStart, startData(step, d), `/?step=${step}`);

describe("the start wizard", () => {
  it("shows four short questions, marks the current one and leads on", async () => {
    const { container } = renderStep("track");
    expect(
      screen.getByRole("heading", { level: 1, name: "Vier korte vragen, dan kun je beginnen" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Ongeveer tien minuten/)).toBeInTheDocument();
    const steps = screen.getByRole("navigation", { name: "Stappen van de start" });
    const links = within(steps).getAllByRole("link");
    expect(links.map((l) => l.textContent)).toEqual([
      "1.Wat ga je halen",
      "2.Je formulier",
      "3.Hoe je schrijft",
      "4.Je planning",
    ]);
    expect(within(steps).getByRole("link", { name: /Wat ga je halen/ })).toHaveAttribute(
      "aria-current",
      "step",
    );
    expect(screen.getByText("Stap 1 van 4")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: /BDB/ })).toBeChecked();
    expect(screen.getByLabelText("Hogeschool of universiteit")).toHaveValue("Hogeschool X");
    expect(screen.getByRole("link", { name: "Volgende stap" })).toHaveAttribute(
      "href",
      `/portfolio/${ID}/start?step=framework`,
    );
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("gets the framework from several files, or the national starting point", async () => {
    const { container } = renderStep("framework", emptyDossier(["bdb"]));
    expect(screen.getByLabelText(/bestand/i)).toHaveAttribute("multiple");
    expect(screen.getByRole("button", { name: "Startpunt gebruiken" })).toBeInTheDocument();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("sums up a framework that is in, with a way to check and confirm it", () => {
    renderStep("framework");
    expect(screen.getByText("1 leeruitkomsten met samen 2 criteria.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Controleer en pas aan" })).toHaveAttribute(
      "href",
      `/portfolio/${ID}/framework`,
    );
  });

  it("shows only the criteria to check; the rest are one fold away", async () => {
    const d = sampleDossier();
    d.framework.outcomes[0]!.criteria[1]!.unverified = true;
    const { container } = renderStep("framework", d);
    expect(
      screen.getByText("1 staat letterlijk in je formulier. 1 loop je na:"),
    ).toBeInTheDocument();
    const check = screen.getByRole("list", { name: "Na te lopen" });
    expect(within(check).getAllByRole("listitem")).toHaveLength(1);
    expect(within(check).getByText(/De les sluit aan bij de beginsituatie/)).toBeInTheDocument();
    expect(within(check).getByRole("link", { name: "Loop na: LU1, criterium 2" })).toHaveAttribute(
      "href",
      `/portfolio/${ID}/framework#c-${C2}-text`,
    );
    expect(screen.getByText("Bekijk de andere criteria (1)")).toBeInTheDocument();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("says so when every criterion is in the form word for word", () => {
    renderStep("framework");
    expect(screen.getByText("Alles staat letterlijk in je formulier.")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Na te lopen" })).toBeNull();
  });

  it("asks how you write: on your own with the coach reading along, or a first draft", async () => {
    const d = sampleDossier();
    d.coachMode = "draft";
    const { container } = renderStep("mode", d);
    const group = screen.getByRole("group", { name: "Hoe wil je schrijven?" });
    expect(
      within(group).getByRole("radio", { name: /Ik schrijf zelf, de coach leest mee/ }),
    ).not.toBeChecked();
    expect(
      within(group).getByRole("radio", { name: /De coach mag een eerste versie maken/ }),
    ).toBeChecked();
    const form = group.closest("form") as HTMLFormElement;
    expect(new FormData(form).get("intent")).toBe("coachMode");
    expect(within(form).getByRole("button", { name: "Opslaan" })).toBeInTheDocument();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("plans the hand-in date and ends at the dossier", async () => {
    const d = sampleDossier();
    d.deadline = "2026-11-20";
    const { container } = renderStep("planning", d);
    expect(screen.getByLabelText("Inleverdatum")).toHaveValue("2026-11-20");
    expect(screen.getByText(/nog 9 dagen/)).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Dagplan" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Klaar, naar je dossier" })).toHaveAttribute(
      "href",
      `/portfolio/${ID}`,
    );
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });
});

it("asks how many hours a day you have for the plan", () => {
  const d = sampleDossier();
  d.hoursPerDay = 6;
  renderStep("planning", d);
  const hours = screen.getByLabelText("Uren per dag");
  expect(hours).toHaveValue(6);
  expect(hours).toHaveAttribute("min", "1");
  expect(hours).toHaveAttribute("max", "12");
  expect(hours.closest("form")).toBe(screen.getByLabelText("Inleverdatum").closest("form"));
});

describe("the anchor on an outcome", () => {
  it("asks what the chapter is about when you begin the outcome", async () => {
    const { container } = render(<OutcomeAnchorAt view={null} begun={false} />);
    const region = screen.getByRole("region", { name: "Waar gaat dit hoofdstuk over?" });
    const group = within(region).getByRole("group", { name: "LU1 Doceren" });
    expect(within(group).getByText(/Welke les laat je zien/)).toBeInTheDocument();
    expect(within(group).getByLabelText("Uit een cursus")).toHaveValue("");
    expect(
      within(group).getByRole("option", { name: "Les of opdracht: Normaliseren" }),
    ).toBeInTheDocument();
    expect(within(group).getByRole("option", { name: "Toets: Eindtoets" })).toBeInTheDocument();
    expect(within(group).getByLabelText("Of beschrijf het kort")).toHaveValue("");
    const form = group.closest("form") as HTMLFormElement;
    expect(new FormData(form).get("intent")).toBe("anchors");
    expect(within(region).getByRole("button", { name: "Bewaar" })).toBeInTheDocument();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("puts focus on the heading after saving, not on a button folded away", async () => {
    const outcome = sampleDossier().framework.outcomes[0]!;
    const Stub = createRoutesStub([
      {
        path: "/",
        action: () => ({ ok: true, intent: "anchors", added: 0 }),
        Component: () => <OutcomeAnchor view={null} outcome={outcome} courses={[]} begun={false} />,
      },
    ]);
    render(<Stub />);
    await userEvent.type(screen.getByLabelText("Of beschrijf het kort"), "Les 3");
    await userEvent.click(screen.getByRole("button", { name: "Bewaar" }));
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Waar gaat dit hoofdstuk over?" })).toHaveFocus(),
    );
  });

  it("folds the question away once you have begun writing", () => {
    render(<OutcomeAnchorAt view={null} begun />);
    const region = screen.getByRole("region", { name: "Waar gaat dit hoofdstuk over?" });
    expect(region.querySelector("details")).not.toHaveAttribute("open");
  });

  it("without courses, asks only for a description and points to Courses", () => {
    render(<OutcomeAnchorAt view={null} begun={false} courses={[]} />);
    expect(screen.queryByLabelText("Uit een cursus")).toBeNull();
    expect(screen.getByRole("link", { name: "Naar Cursussen" })).toHaveAttribute(
      "href",
      "/courses",
    );
  });

  it("says what the outcome is about, with the same question one fold away to change it", async () => {
    const { container } = render(
      <OutcomeAnchorAt
        view={{ kind: "test", course: "Databases", item: "Eindtoets", query: { course: "c1" } }}
        anchor={{ course: { courseId: "c1", itemId: "toets-1" } }}
      />,
    );
    expect(screen.getByRole("heading", { name: "Waar gaat dit over?" })).toBeInTheDocument();
    expect(screen.getByText("Toets: Eindtoets uit Databases")).toBeInTheDocument();
    expect(screen.getByText("Wijzig")).toBeInTheDocument();
    expect(screen.getByLabelText("Uit een cursus")).toHaveValue("c1:toets-1");
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("says when the chosen course is gone", () => {
    render(
      <OutcomeAnchorAt
        view={{ kind: "module", gone: true, query: {} }}
        anchor={{ course: { courseId: "weg" } }}
      />,
    );
    expect(screen.getByText(/niet meer te vinden/)).toBeInTheDocument();
  });
});

function OutcomeAnchorAt({
  courses = [course],
  begun = false,
  ...props
}: Partial<Parameters<typeof OutcomeAnchor>[0]> &
  Pick<Parameters<typeof OutcomeAnchor>[0], "view">) {
  const outcome = sampleDossier().framework.outcomes[0]!;
  const Stub = createRoutesStub([
    {
      path: "/",
      Component: () => (
        <OutcomeAnchor outcome={outcome} courses={courses} begun={begun} {...props} />
      ),
    },
  ]);
  return <Stub />;
}
