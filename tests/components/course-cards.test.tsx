import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "vitest-axe";
import { createRoutesStub } from "react-router";
import { ActivitiesSection } from "~/components/courses/ActivitiesSection";
import { CopyCardForm } from "~/components/courses/CardActions";
import type { CopyAsk, CopyTarget } from "~/lib/courses/cards";
import type { CourseData } from "~/lib/courses/types";
import { ACT1, ACT2, alignedCourse, LO1, LO2, TEST1 } from "../courses/fixtures";

const axeOpts = { rules: { "color-contrast": { enabled: false } } };

const TARGETS: CopyTarget[] = [
  { id: "t-work", name: "Workshop SQL", accepts: ["activity", "assessment"] },
  { id: "t-test", name: "Losse toets", accepts: ["assessment"] },
];

function renderBoard({
  data = alignedCourse(),
  targets = TARGETS,
  locale = "nl",
  answer = null,
}: {
  data?: CourseData;
  targets?: CopyTarget[];
  locale?: string;
  answer?: unknown;
} = {}) {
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
          Component: () => <ActivitiesSection courseId="c1" data={data} targets={targets} />,
        },
      ],
    },
  ]);
  const view = render(<Stub initialEntries={["/courses/c1"]} />);
  return { ...view, sent };
}

const cardOf = (id: string) => document.getElementById(`item-${id}`) as HTMLElement;
const named = (action: string, title: string) => new RegExp(`^${action}\\W+${title}$`);
async function openCard(id: string, title: string, edit = "Bewerken") {
  await screen.findByRole("heading", { level: 4, name: title });
  await userEvent.click(within(cardOf(id)).getByRole("button", { name: named(edit, title) }));
}

const off = (d: CourseData, id: string) => {
  for (const c of [...d.activities, ...d.assessments]) if (c.id === id) c.inactive = true;
  return d;
};

describe("A card's own actions: duplicate, switch off, copy to, remove (deel 5)", () => {
  it("offers them in the open card, each named after the card", async () => {
    renderBoard();
    await openCard(ACT1, "Les normaliseren");
    const card = cardOf(ACT1);
    for (const action of ["Dupliceren", "Zet op niet actief", "Verwijderen"])
      expect(
        within(card).getByRole("button", { name: named(action, "Les normaliseren") }),
      ).toBeVisible();
    expect(
      within(card).getByRole("group", { name: "Kopiëren naar een ander ontwerp" }),
    ).toBeVisible();
  });

  it("sends the card's intent with its id", async () => {
    const { sent } = renderBoard();
    await openCard(ACT1, "Les normaliseren");
    await userEvent.click(
      within(cardOf(ACT1)).getByRole("button", {
        name: named("Zet op niet actief", "Les normaliseren"),
      }),
    );
    await screen.findByRole("region", { name: "Lessen en toetsen per week" });
    expect(Object.fromEntries(sent.at(-1)!)).toEqual({
      intent: "set-card-active",
      id: ACT1,
      active: "no",
    });
  });

  it("lists only the designs that can hold this kind of card", async () => {
    renderBoard();
    await openCard(ACT1, "Les normaliseren");
    const lesson = within(cardOf(ACT1)).getByRole("combobox", { name: "Naar ontwerp" });
    expect(
      within(lesson)
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["Workshop SQL"]);
    await openCard(TEST1, "Eindopdracht");
    const test = within(cardOf(TEST1)).getByRole("combobox", { name: "Naar ontwerp" });
    expect(
      within(test)
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["Workshop SQL", "Losse toets"]);
  });

  it("offers no Dupliceren in a single lesson, which holds only its one card", async () => {
    const d = alignedCourse();
    renderBoard({
      data: { ...d, size: "lesson", activities: [d.activities[0]!], assessments: [] },
    });
    await openCard(ACT1, "Les normaliseren");
    const card = cardOf(ACT1);
    expect(within(card).queryByRole("button", { name: /^Dupliceren/ })).toBeNull();
    expect(within(card).getByRole("button", { name: /^Zet op niet actief/ })).toBeVisible();
  });

  it("says so when there is no other design to copy to", async () => {
    renderBoard({ targets: [{ id: "t-test", name: "Losse toets", accepts: ["assessment"] }] });
    await openCard(ACT1, "Les normaliseren");
    const card = cardOf(ACT1);
    expect(within(card).queryByRole("combobox", { name: "Naar ontwerp" })).toBeNull();
    expect(
      within(card).getByText("Je hebt nog geen ander ontwerp waar deze kaart in past."),
    ).toBeVisible();
  });

  it("shows an inactive card grey with its reason, and offers to switch it on again", async () => {
    renderBoard({ data: off(alignedCourse(), TEST1) });
    await screen.findByRole("region", { name: "Lessen en toetsen per week" });
    const card = cardOf(TEST1);
    expect(within(card).getByText("Niet actief")).toBeVisible();
    expect(within(card).getByText(/Telt niet mee in de controle/)).toBeVisible();
    expect(card.className).not.toContain("bg-slate-900");
    await openCard(TEST1, "Eindopdracht");
    expect(
      within(card).getByRole("button", { name: named("Zet weer op actief", "Eindopdracht") }),
    ).toBeVisible();
  });

  it("leaves an inactive card out of what a week holds", async () => {
    renderBoard({ data: off(alignedCourse(), ACT2) });
    const region = await screen.findByRole("region", { name: "Lessen en toetsen per week" });
    const week2 = within(region).getByRole("heading", { level: 3, name: /Week 2/ }).parentElement!;
    expect(within(week2).getByText("1 toets")).toBeInTheDocument();
  });

  it("has no a11y violations, also with an inactive card open", async () => {
    const { container } = renderBoard({ data: off(alignedCourse(), ACT1) });
    await openCard(ACT1, "Les normaliseren");
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("speaks English", async () => {
    renderBoard({ locale: "en", data: off(alignedCourse(), ACT1) });
    await openCard(ACT1, "Les normaliseren", "Edit");
    const card = cardOf(ACT1);
    expect(within(card).getByText("Inactive")).toBeVisible();
    expect(
      within(card).getByRole("button", { name: named("Make active again", "Les normaliseren") }),
    ).toBeVisible();
    expect(within(card).getByRole("group", { name: "Copy to another design" })).toBeVisible();
  });
});

const ASK: CopyAsk = {
  cardId: TEST1,
  targetId: "t-work",
  targetName: "Workshop SQL",
  outcomes: [
    { id: LO1, text: "Je ontwerpt een datamodel.", choice: "new" },
    { id: LO2, text: "Je legt normaliseren uit.", choice: "w-2" },
  ],
  options: [
    { id: "w-1", text: "Je bevraagt een database." },
    { id: "w-2", text: "Je legt normaliseren uit" },
  ],
};

describe("Kopiëren naar asks where the outcomes go", () => {
  it("asks per outcome, with the proposal chosen, and sends the choices", async () => {
    const { sent, container } = renderBoard({
      answer: { ok: true, intent: "copy-card-to", ask: ASK },
    });
    await openCard(TEST1, "Eindopdracht");
    const card = cardOf(TEST1);
    await userEvent.selectOptions(
      within(card).getByRole("combobox", { name: "Naar ontwerp" }),
      "t-work",
    );
    await userEvent.click(
      within(card).getByRole("button", { name: named("Kopiëren", "Eindopdracht") }),
    );
    const ask = await within(card).findByRole("group", { name: "Leeruitkomsten in Workshop SQL" });
    const first = within(ask).getByRole("combobox", {
      name: "Je ontwerpt een datamodel. gaat naar",
    });
    expect(first).toHaveValue("new");
    // The question takes focus, so it is not missed (no toast says it twice).
    expect(first).toHaveFocus();
    expect(
      within(first)
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual([
      "Voeg toe als nieuwe leeruitkomst",
      "Je bevraagt een database.",
      "Je legt normaliseren uit",
    ]);
    expect(
      within(ask).getByRole("combobox", { name: "Je legt normaliseren uit. gaat naar" }),
    ).toHaveValue("w-2");
    expect((await axe(container, axeOpts)).violations).toEqual([]);

    await userEvent.selectOptions(first, "w-1");
    await userEvent.click(
      within(ask).getByRole("button", { name: named("Kopiëren", "Eindopdracht") }),
    );
    expect(Object.fromEntries(sent.at(-1)!)).toEqual({
      intent: "copy-card-to",
      id: TEST1,
      targetId: "t-work",
      confirm: "1",
      [`outcome:${LO1}`]: "w-1",
      [`outcome:${LO2}`]: "w-2",
    });
  });

  it("shows the question only at the card it is about", async () => {
    renderBoard({ answer: { ok: true, intent: "copy-card-to", ask: ASK } });
    await openCard(ACT1, "Les normaliseren");
    await userEvent.click(
      within(cardOf(ACT1)).getByRole("button", { name: named("Kopiëren", "Les normaliseren") }),
    );
    await screen.findByRole("region", { name: "Lessen en toetsen per week" });
    expect(screen.queryByRole("group", { name: "Leeruitkomsten in Workshop SQL" })).toBeNull();
  });
});

describe("CopyCardForm on its own (a colleague's shared design)", () => {
  it("copies a card without the actions that change the design", async () => {
    const Stub = createRoutesStub([
      {
        id: "root",
        path: "/",
        loader: () => ({ locale: "nl", user: null }),
        children: [
          {
            path: "courses/shared/c9",
            Component: () => (
              <ul>
                <li>
                  <CopyCardForm
                    cardId={ACT1}
                    title="Les normaliseren"
                    kind="activity"
                    targets={TARGETS}
                  />
                </li>
              </ul>
            ),
          },
        ],
      },
    ]);
    const { container } = render(<Stub initialEntries={["/courses/shared/c9"]} />);
    expect(
      await screen.findByRole("group", { name: "Kopiëren naar een ander ontwerp" }),
    ).toBeVisible();
    expect(screen.queryByRole("button", { name: /Dupliceren/ })).toBeNull();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });
});
