import { describe, expect, it } from "vitest";
import type { ComponentType } from "react";
import { render, screen, within } from "@testing-library/react";
import { axe } from "vitest-axe";
import { createRoutesStub } from "react-router";
import CoursePage from "~/routes/courses.$id";
import { checkAlignment, coverageMatrix } from "~/lib/courses/alignment";
import { emptyCourseData } from "~/lib/courses/schema";
import type { CourseData } from "~/lib/courses/types";
import { alignedCourse } from "../courses/fixtures";

const axeOpts = { rules: { "color-contrast": { enabled: false } } };

// createRoutesStub doesn't inject loaderData in library mode; pass it through a wrapper.
// biome-ignore lint/suspicious/noExplicitAny: route components take framework-typed props
function renderRoute(Component: ComponentType<any>, loaderData: unknown, entry = "/") {
  const Stub = createRoutesStub([
    { path: "/", Component: () => <Component loaderData={loaderData} /> },
  ]);
  return render(<Stub initialEntries={[entry]} />);
}

const members = {
  myRole: "owner",
  ownerName: "Anna",
  members: [],
  candidates: [],
  transferTo: [],
};

const dossier = {
  id: "d1",
  name: "BKE-dossier",
  outcomes: [{ code: "1", title: "Toetsen", criteria: [{ id: "k1", text: "Je toetst." }] }],
};

function pageData(data: CourseData, extra: Record<string, unknown> = {}) {
  return {
    course: { id: "c1", name: "Klantgesprek", contextProfileId: null, data },
    profiles: [],
    findings: checkAlignment(data),
    matrix: coverageMatrix(data),
    linkedWork: [],
    dossiers: [dossier],
    members,
    ...extra,
  };
}

const headings = () =>
  screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent?.trim());

const lessonOnly = (): CourseData => ({
  ...alignedCourse(),
  activities: [alignedCourse().activities[0]!],
  assessments: [],
});

// Seam: the rendered settings tab per form. A block is a region with its heading.
describe("Settings per form (design routes, step 6)", () => {
  it("gives a workshop its length and group, linked work, sharing, members and a copy, nothing of a module", async () => {
    const { container } = renderRoute(
      CoursePage,
      pageData({ ...lessonOnly(), size: "workshop" }),
      "/?tab=settings",
    );
    const shown = headings();
    for (const h of [
      "Workshopgegevens",
      "Duur en groep",
      "Gekoppeld werk",
      "Samen aan deze cursus werken",
      "Kopiëren voor een nieuwe uitvoering",
    ])
      expect(shown).toContain(h);
    for (const h of [
      "Cursusgegevens",
      "Lesrooster",
      "Disciplines",
      "Modulewijzer en modulehandleiding",
      "Hoort bij opleiding",
    ])
      expect(shown).not.toContain(h);
    // No BKE evidence for a workshop, even with a dossier to put it in.
    expect(screen.queryByText("Gebruik als bewijs in BDB/BKE", { selector: "summary" })).toBeNull();
    const details = screen.getByRole("region", { name: "Workshopgegevens" });
    expect(within(details).getByLabelText("Naam")).toHaveValue("Klantgesprek");
    expect(within(details).queryByLabelText("Studielast (EC)")).toBeNull();
    expect(within(details).queryByLabelText("Startdatum")).toBeNull();
    const schedule = screen.getByRole("region", { name: "Duur en groep" });
    expect(within(schedule).getByLabelText("Groepsgrootte")).toBeVisible();
    expect(within(schedule).getByLabelText("Contactvorm")).toBeVisible();
    expect(within(schedule).getByLabelText("Duur (minuten)")).toBeVisible();
    expect(within(schedule).queryByLabelText("Aantal weken")).toBeNull();
    expect(within(schedule).queryByLabelText("Lesmomenten per week")).toBeNull();
    const copy = screen.getByRole("region", { name: "Kopiëren voor een nieuwe uitvoering" });
    expect(within(copy).getByLabelText("Naam van de kopie")).toBeRequired();
    expect(within(copy).queryByLabelText("Studiejaar")).toBeNull();
    expect(within(copy).queryByLabelText("Nieuwe startdatum")).toBeNull();
    expect(within(copy).getByText(/Het origineel blijft zoals het is\./)).toBeVisible();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("gives a single lesson what a workshop has, without members or delivery mode", () => {
    renderRoute(CoursePage, pageData({ ...lessonOnly(), size: "lesson" }), "/?tab=settings");
    const schedule = screen.getByRole("region", { name: "Duur en groep" });
    expect(within(schedule).getByLabelText("Groepsgrootte")).toBeVisible();
    // Where the lesson is given sits on its card.
    expect(within(schedule).queryByLabelText("Contactvorm")).toBeNull();
    const shown = headings();
    expect(shown).toContain("Lesgegevens");
    expect(shown).toContain("Duur en groep");
    expect(shown).toContain("Gekoppeld werk");
    expect(shown).not.toContain("Samen aan deze cursus werken");
  });

  it("still shows the members of a single lesson that has them, so they can be taken off", () => {
    const withMember = {
      ...members,
      members: [{ userId: "u2", name: "Bert", role: "editor" }],
    };
    renderRoute(
      CoursePage,
      pageData({ ...lessonOnly(), size: "lesson" }, { members: withMember }),
      "/?tab=settings",
    );
    expect(headings()).toContain("Samen aan deze cursus werken");
  });

  it("gives a single test its study year and examiners, evidence, members and a copy; no schedule or module", async () => {
    const data: CourseData = {
      ...alignedCourse(),
      activities: [],
      assessments: [alignedCourse().assessments[1]!],
      size: "test",
      studyYear: "2026-2027",
      examiners: "Docenten Informatica",
      code: "DB1",
    };
    const { container } = renderRoute(CoursePage, pageData(data), "/?tab=settings");
    const shown = headings();
    for (const h of ["Lesrooster", "Duur en groep", "Modulewijzer en modulehandleiding"])
      expect(shown).not.toContain(h);
    expect(shown).toContain("Samen aan deze cursus werken");
    const details = screen.getByRole("region", { name: "Toetsgegevens" });
    expect(within(details).getByLabelText("Studiejaar")).toHaveValue("2026-2027");
    expect(within(details).getByLabelText("Examinator(en)")).toHaveValue("Docenten Informatica");
    expect(within(details).queryByLabelText("Modulecode")).toBeNull();
    expect(within(details).queryByLabelText("Studielast (EC)")).toBeNull();
    // The study year and examiners go with the details, in the same form.
    const form = within(details).getByRole("button", { name: "Opslaan" }).closest("form");
    expect(form?.querySelector('input[name="intent"]')).toHaveValue("settings");
    expect(screen.getByText("Gebruik als bewijs in BDB/BKE", { selector: "summary" })).toBeTruthy();
    const copy = screen.getByRole("region", { name: "Kopiëren voor een nieuwe uitvoering" });
    expect(within(copy).getByLabelText("Studiejaar")).toHaveValue("2026-2027");
    expect(within(copy).queryByLabelText("Nieuwe startdatum")).toBeNull();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("offers to make work a lesson only where one can be added", () => {
    const work = [
      {
        generationId: "g1",
        toolName: "Lesplan",
        itemTitle: null,
        createdAt: new Date(),
        asLesson: true,
      },
    ];
    const test: CourseData = { ...emptyCourseData(), size: "test" };
    const { unmount } = renderRoute(
      CoursePage,
      pageData(test, { linkedWork: work }),
      "/?tab=settings",
    );
    expect(screen.queryByRole("button", { name: "Neem op als les" })).toBeNull();
    unmount();
    const full = renderRoute(
      CoursePage,
      pageData({ ...lessonOnly(), size: "lesson" }, { linkedWork: work }),
      "/?tab=settings",
    );
    expect(screen.queryByRole("button", { name: "Neem op als les" })).toBeNull();
    full.unmount();
    renderRoute(
      CoursePage,
      pageData({ ...test, size: "workshop" }, { linkedWork: work }),
      "/?tab=settings",
    );
    expect(screen.getByRole("button", { name: "Neem op als les" })).toBeVisible();
  });

  it("keeps everything for a course", () => {
    renderRoute(CoursePage, pageData(alignedCourse()), "/?tab=settings");
    const details = screen.getByRole("region", { name: "Cursusgegevens" });
    expect(within(details).getByLabelText("Studielast (EC)")).toBeVisible();
    expect(within(details).getByLabelText("Startdatum")).toBeVisible();
    expect(within(details).queryByLabelText("Examinator(en)")).toBeNull();
    expect(headings()).toEqual(
      expect.arrayContaining(["Lesrooster", "Modulewijzer en modulehandleiding", "Gekoppeld werk"]),
    );
  });
});

describe("Changing the form only when it fits", () => {
  const sizeGroup = () =>
    within(screen.getByRole("region", { name: "Cursusgegevens" })).getByRole("group", {
      name: "Wat is het?",
    });

  it("switches off a form the design does not fit, with what to do first", async () => {
    const { container } = renderRoute(CoursePage, pageData(alignedCourse()), "/?tab=settings");
    const lesson = within(sizeGroup()).getByRole("radio", { name: "Een losse les" });
    expect(lesson).toBeDisabled();
    expect(lesson).toHaveAccessibleDescription(
      "Kan nu niet. Haal eerst de toetsen weg. Houd eerst één les of toets over.",
    );
    expect(within(sizeGroup()).getByRole("radio", { name: "Een workshop" })).toBeEnabled();
    expect(within(sizeGroup()).getByRole("radio", { name: "Een cursus" })).toBeChecked();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("keeps a course in a programme a course until it is taken out", () => {
    const placed = [{ programmeId: "p1", name: "HBO-ICT", teamName: "ICT", year: 1, period: 1 }];
    renderRoute(
      CoursePage,
      pageData(emptyCourseData(), { programmes: { placed, options: [] } }),
      "/?tab=settings",
    );
    expect(
      within(sizeGroup()).getByRole("radio", { name: "Een workshop" }),
    ).toHaveAccessibleDescription("Kan nu niet. Haal het eerst uit de opleiding en de leerlijn.");
  });
});

describe("Controle per form", () => {
  it("shows the coverage matrix only when there are tests; findings and improvements always", () => {
    renderRoute(CoursePage, pageData({ ...lessonOnly(), size: "workshop" }), "/?tab=check");
    expect(headings()).not.toContain("Dekkingsmatrix");
    expect(headings()).toEqual(expect.arrayContaining(["Verbeterpunten", "Aandachtspunten"]));
  });
});
