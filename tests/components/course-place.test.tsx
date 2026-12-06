import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "vitest-axe";
import { createRoutesStub } from "react-router";
import { ActivitiesSection } from "~/components/courses/ActivitiesSection";
import { PlaceInCourse } from "~/components/courses/PlaceInCourse";
import { CardOrigins } from "~/components/courses/CardOrigin";
import type { CourseData } from "~/lib/courses/types";
import type { PlaceAsk, PlaceTarget } from "~/lib/courses/place";
import { alignedCourse, LO2 } from "../courses/fixtures";

const axeOpts = { rules: { "color-contrast": { enabled: false } } };

function stub(Component: () => React.ReactNode, answer: unknown = null, locale = "nl") {
  const sent: FormData[] = [];
  const Stub = createRoutesStub([
    {
      id: "root",
      path: "/",
      loader: () => ({ locale, user: null }),
      children: [
        {
          path: "courses/c1",
          action: async ({ request }) => {
            sent.push(await request.formData());
            return answer;
          },
          Component,
        },
      ],
    },
  ]);
  const view = render(<Stub initialEntries={["/courses/c1"]} />);
  return { ...view, sent };
}

const TARGETS: PlaceTarget[] = [
  { id: "k1", name: "Databases", move: true },
  { id: "k2", name: "Cursus van Bram", move: false },
];

describe("Onderbrengen bij een cursus (deel 6)", () => {
  it("asks for the course, move or copy and an optional week, and sends them", async () => {
    const { container, sent } = stub(() => <PlaceInCourse targets={TARGETS} canMove />);
    await screen.findByRole("heading", { name: "Onderbrengen bij een cursus" });
    const group = screen.getByRole("group", { name: "Wat gebeurt er met dit ontwerp?" });
    expect(within(group).getByRole("radio", { name: /Verplaatsen/ })).toBeChecked();
    await userEvent.selectOptions(screen.getByLabelText("Cursus"), "k1");
    await userEvent.type(screen.getByLabelText("In week"), "3");
    await userEvent.click(screen.getByRole("button", { name: "Onderbrengen" }));
    await vi.waitFor(() => expect(sent).toHaveLength(1));
    expect(Object.fromEntries(sent[0]!)).toMatchObject({
      intent: "place-in-course",
      targetId: "k1",
      mode: "move",
      week: "3",
    });
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("offers only copying to a co-owner or editor, and says why", async () => {
    stub(() => <PlaceInCourse targets={TARGETS} canMove={false} />);
    await screen.findByRole("heading", { name: "Onderbrengen bij een cursus" });
    expect(screen.queryByRole("radio", { name: /Verplaatsen/ })).toBeNull();
    expect(
      screen.getByText(
        "Verplaatsen kan alleen de eigenaar van dit ontwerp, en alleen naar een cursus waarvan je eigenaar of mede-eigenaar bent.",
      ),
    ).toBeInTheDocument();
  });

  it("says so when there is no course yet", async () => {
    stub(() => <PlaceInCourse targets={[]} canMove />);
    expect(
      await screen.findByText("Je hebt nog geen cursus om dit ontwerp in onder te brengen."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Onderbrengen" })).toBeNull();
  });

  it("shows the server's question per outcome, takes focus and confirms", async () => {
    const ask: PlaceAsk = {
      targetId: "k1",
      targetName: "Databases",
      mode: "move",
      week: 2,
      outcomes: [
        { id: "w-lo-a", text: "Je legt normaliseren uit.", choice: LO2 },
        { id: "w-lo-b", text: "Je tekent een ERD.", choice: "new" },
      ],
      options: [{ id: LO2, text: "Je legt normaliseren uit." }],
    };
    const { container, sent } = stub(() => <PlaceInCourse targets={TARGETS} canMove />, {
      ok: true,
      intent: "place-in-course",
      ask,
    });
    await screen.findByRole("heading", { name: "Onderbrengen bij een cursus" });
    await userEvent.click(screen.getByRole("button", { name: "Onderbrengen" }));
    const legend = await screen.findByRole("group", { name: "Leeruitkomsten in Databases" });
    const first = within(legend).getByLabelText("Je legt normaliseren uit. gaat naar");
    expect(first).toHaveFocus();
    expect(within(legend).getByLabelText("Je tekent een ERD. gaat naar")).toHaveValue("new");
    await userEvent.click(within(legend).getByRole("button", { name: "Onderbrengen" }));
    await vi.waitFor(() => expect(sent).toHaveLength(2));
    expect(Object.fromEntries(sent[1]!)).toMatchObject({
      intent: "place-in-course",
      targetId: "k1",
      mode: "move",
      week: "2",
      confirm: "1",
      "outcome:w-lo-a": LO2,
      "outcome:w-lo-b": "new",
    });
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });
});

/** The course with a workshop placed in it as a block of one lesson. */
function withBlock(): CourseData {
  const d = alignedCourse();
  d.blocks = [{ id: "b1", name: "Workshop ERD" }];
  d.activities.push({
    id: "w-act",
    title: "ERD-les",
    kind: "lesson",
    outcomeIds: [],
    blockId: "b1",
  });
  return d;
}

describe("A workshop's block and Losmaken on the course board (deel 6)", () => {
  it("names the workshop on its cards", async () => {
    stub(() => <ActivitiesSection courseId="c1" data={withBlock()} />);
    await screen.findByRole("heading", { level: 4, name: "ERD-les" });
    const card = document.getElementById("item-w-act") as HTMLElement;
    expect(within(card).getByText("Workshop: Workshop ERD")).toBeInTheDocument();
    expect(
      within(document.getElementById("item-act-1") as HTMLElement).queryByText(/^Workshop:/),
    ).toBeNull();
  });

  it("offers Losmaken to whoever manages the course, the whole workshop for a block", async () => {
    const { container, sent } = stub(() => (
      <ActivitiesSection courseId="c1" data={withBlock()} detach />
    ));
    await screen.findByRole("heading", { level: 4, name: "ERD-les" });
    const card = document.getElementById("item-w-act") as HTMLElement;
    await userEvent.click(within(card).getByRole("button", { name: /^Bewerken\W+ERD-les$/ }));
    await userEvent.click(
      within(card).getByRole("button", { name: /^Workshop losmaken\W+ERD-les$/ }),
    );
    await vi.waitFor(() => expect(sent).toHaveLength(1));
    expect(Object.fromEntries(sent[0]!)).toEqual({ intent: "detach-card", id: "w-act" });
    const lesson = document.getElementById("item-act-1") as HTMLElement;
    expect(
      within(lesson).getByRole("button", { name: /^Losmaken\W+Les normaliseren$/, hidden: true }),
    ).toBeInTheDocument();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("offers no Losmaken to an editor, nor in a design that is no course", async () => {
    stub(() => <ActivitiesSection courseId="c1" data={withBlock()} />);
    await screen.findByRole("heading", { level: 4, name: "ERD-les" });
    expect(screen.queryByRole("button", { name: /Losmaken/, hidden: true })).toBeNull();
  });
});

describe("Where a card was copied from and to (deel 7)", () => {
  it("shows 'Kopie van' on a copy, as a link when the teacher can open the original", async () => {
    const d = alignedCourse();
    d.activities[0]!.copiedFrom = {
      designId: "les",
      cardId: "l-act",
      name: "Losse les",
      at: "2026-12-06",
    };
    const { container } = stub(() => (
      <CardOrigins value={{ copies: {}, open: ["les"] }}>
        <ActivitiesSection courseId="c1" data={d} />
      </CardOrigins>
    ));
    await screen.findByRole("heading", { level: 4, name: "Les normaliseren" });
    const card = document.getElementById("item-act-1") as HTMLElement;
    expect(
      within(card).getByRole("link", { name: /^Kopie van Losse les \(6 dec\.? 2026\)$/ }),
    ).toHaveAttribute("href", "/courses/les");
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("shows 'Kopie van' as text when the original is not the teacher's to open", async () => {
    const d = alignedCourse();
    d.activities[0]!.copiedFrom = { designId: "weg", name: "Oud ontwerp", at: "2026-12-06" };
    stub(() => <ActivitiesSection courseId="c1" data={d} />);
    await screen.findByRole("heading", { level: 4, name: "Les normaliseren" });
    const card = document.getElementById("item-act-1") as HTMLElement;
    expect(within(card).getByText(/^Kopie van Oud ontwerp \(6 dec\.? 2026\)$/)).toBeInTheDocument();
    expect(within(card).queryByRole("link", { name: /Kopie van/ })).toBeNull();
  });

  it("shows 'Gekopieerd naar' on the original, with a link per design", async () => {
    stub(() => (
      <CardOrigins
        value={{
          copies: {
            "act-1": [
              { id: "k1", name: "Databases" },
              { id: "k2", name: "Webtech" },
            ],
          },
          open: ["k1", "k2"],
        }}
      >
        <ActivitiesSection courseId="c1" data={alignedCourse()} />
      </CardOrigins>
    ));
    await screen.findByRole("heading", { level: 4, name: "Les normaliseren" });
    const card = document.getElementById("item-act-1") as HTMLElement;
    expect(within(card).getByText(/Gekopieerd naar/)).toBeInTheDocument();
    expect(within(card).getByRole("link", { name: "Webtech" })).toHaveAttribute(
      "href",
      "/courses/k2",
    );
  });
});
