import { describe, expect, it } from "vitest";
import { render as rtlRender, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRoutesStub } from "react-router";
import { axe } from "vitest-axe";
import { GuidedWriting, guidedDone, guidedPending } from "~/components/portfolio/GuidedWriting";
import { nl } from "~/lib/i18n/messages/nl";
import type { GuidedSectionView } from "~/lib/portfolio/guided";
import { C1, C2 } from "../portfolio/fixtures";

const axeOpts = { rules: { "color-contrast": { enabled: false } } };

function render(node: React.ReactNode) {
  const Stub = createRoutesStub([{ path: "/", Component: () => <form>{node}</form> }]);
  return rtlRender(<Stub initialEntries={["/"]} />);
}

const sections: GuidedSectionView[] = [
  {
    id: "s1",
    title: "Beginsituatie",
    description: "Beschrijf de groep.",
    criterionIds: [C2],
    fromOutline: true,
    n: 1,
    covers: [2],
    questions: ["Welke groep had je?", "Wat konden ze al?"],
    answers: ["Tweedejaars.", ""],
    drafted: false,
    known: [],
  },
  {
    id: "s2",
    title: "Opbouw van de les",
    criterionIds: [C1],
    fromOutline: true,
    n: 2,
    covers: [1],
    questions: [],
    answers: [],
    drafted: false,
    known: ["Lesopzet les 4", "Feedback werkplekbegeleider"],
  },
];

describe("GuidedWriting: the coach asks, you tell", () => {
  it("lists each part with what it asks and the criteria it covers", async () => {
    const { container } = render(<GuidedWriting sections={sections} draftMode={false} />);
    const region = screen.getByRole("region", { name: "Vertel per onderdeel" });
    const items = within(region).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(within(items[0]!).getByRole("heading", { name: "Beginsituatie" })).toBeInTheDocument();
    expect(within(items[0]!).getByText("Beschrijf de groep.")).toBeInTheDocument();
    expect(within(items[0]!).getByText("Dekt criterium 2")).toBeInTheDocument();
    expect(within(region).getByText(/De coach vraagt, jij vertelt/)).toBeInTheDocument();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("an empty part begins with the coach's questions, or with writing it yourself", () => {
    render(<GuidedWriting sections={sections} draftMode={false} />);
    const ask = screen.getByRole("button", {
      name: "Begin met de vragen van de coach: Opbouw van de les",
    });
    expect(ask).toHaveAttribute("name", "intent");
    expect(ask).toHaveAttribute("value", "guideQuestions:s2");
    expect(
      screen.getByRole("button", { name: "Ik schrijf het zelf: Opbouw van de les" }),
    ).toHaveAttribute("type", "button");
  });

  it("says what LimeOnIt already knows from the evidence, so the coach does not ask it", () => {
    render(<GuidedWriting sections={sections} draftMode={false} />);
    const items = within(screen.getByRole("region", { name: "Vertel per onderdeel" })).getAllByRole(
      "listitem",
    );
    expect(
      within(items[1]!).getByText(
        "Dit weet LimeOnIt al uit je bewijs en vraagt het dus niet: Lesopzet les 4, Feedback werkplekbegeleider.",
      ),
    ).toBeInTheDocument();
    expect(within(items[0]!).queryByText(/Dit weet LimeOnIt al/)).toBeNull();
  });

  it("names the course too, when the chapter has one", () => {
    render(<GuidedWriting sections={sections} draftMode={false} course="Databases" />);
    expect(
      screen.getByText(
        "Dit weet LimeOnIt al uit je bewijs en uit je cursus Databases, en vraagt het dus niet: Lesopzet les 4, Feedback werkplekbegeleider.",
      ),
    ).toBeInTheDocument();
    // "Uit je cursus" already says what the course holds: no line of its own per part.
    expect(screen.queryByText(/Wat je cursus/)).toBeNull();
  });

  it("writing it yourself folds the part away and puts you in your text", async () => {
    render(
      <>
        <GuidedWriting sections={sections} draftMode={false} />
        <textarea name="text" aria-label="Je tekst" />
      </>,
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Ik schrijf het zelf: Opbouw van de les" }),
    );
    expect(screen.getByRole("textbox", { name: "Je tekst" })).toHaveFocus();
    expect(
      screen.queryByRole("button", { name: /Begin met de vragen van de coach: Opbouw/ }),
    ).toBeNull();
    expect(screen.getByText("Je schrijft dit onderdeel zelf.")).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: "Toch de vragen: Opbouw van de les" }),
    );
    expect(
      screen.getByRole("button", { name: "Begin met de vragen van de coach: Opbouw van de les" }),
    ).toBeInTheDocument();
  });

  it("gives every question its own labelled answer field, with what was saved", () => {
    render(<GuidedWriting sections={sections} draftMode={false} />);
    const first = screen.getByRole("textbox", { name: "Welke groep had je?" });
    expect(first).toHaveAttribute("name", "answer:s1");
    expect(first).toHaveValue("Tweedejaars.");
    expect(screen.getByRole("textbox", { name: "Wat konden ze al?" })).toHaveValue("");
  });

  it("in coaching mode keeps the answers as notes: no first-version button", () => {
    render(<GuidedWriting sections={sections} draftMode={false} />);
    expect(screen.queryByRole("button", { name: /eerste versie/ })).toBeNull();
    expect(screen.getByText(/Schrijf je hoofdstuk zelf/)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Ik schrijf het zelf: Beginsituatie" }),
    ).toBeInTheDocument();
  });

  it("in draft mode offers a first version from the answers, per part with questions", async () => {
    const { container } = render(<GuidedWriting sections={sections} draftMode />);
    const make = screen.getByRole("button", {
      name: "Maak hier een eerste versie van: Beginsituatie",
    });
    expect(make).toHaveAttribute("value", "guideDraft:s1");
    expect(screen.queryByRole("button", { name: /eerste versie van: Opbouw/ })).toBeNull();
    expect(screen.getByText(/Wat ontbreekt, blijft een gele open plek/)).toBeInTheDocument();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("names a criterion part by its number when the form gives no outline", () => {
    render(
      <GuidedWriting
        sections={[
          {
            id: C1,
            title: "De les heeft een heldere structuur.",
            criterionIds: [C1],
            fromOutline: false,
            n: 1,
            covers: [1],
            questions: [],
            answers: [],
            drafted: false,
            known: [],
          },
        ]}
        draftMode={false}
      />,
    );
    expect(screen.getByRole("heading", { name: "Criterium 1" })).toBeInTheDocument();
    expect(screen.getByText("De les heeft een heldere structuur.")).toBeInTheDocument();
    expect(screen.queryByText("Dekt criterium 1")).toBeNull();
  });

  it("folds a part that is in the chapter: the answers stay one click away", () => {
    const written = sections.map((s) => ({ ...s, drafted: true }));
    render(<GuidedWriting sections={written} draftMode />);
    expect(screen.getAllByText("Staat in je hoofdstuk.")).toHaveLength(2);
    const fold = screen.getAllByText("Je antwoorden")[0]!.closest("details");
    expect(fold).not.toHaveAttribute("open");
  });
});

describe("GuidedWriting: all parts at once, under More", () => {
  it("keeps asking everything, Grill me and the whole chapter in one fold", async () => {
    const { container } = render(<GuidedWriting sections={sections} draftMode />);
    const more = screen.getByText("Alle onderdelen tegelijk").closest("details");
    expect(more).not.toHaveAttribute("open");
    const all = within(more!).getByRole("button", { name: "Stel alle vragen" });
    expect(all).toHaveAttribute("value", "guideQuestionsAll");
    const grill = within(more!).getByRole("button", { name: "Grill me" });
    expect(grill).toHaveAttribute("value", "guideGrill");
    expect(grill).toHaveAccessibleDescription(/vraagt door waar je antwoord vaag is/);
    const write = within(more!).getByRole("button", { name: "Stel het hoofdstuk op" });
    expect(write).toHaveAttribute("value", "guideDraftAll");
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("offers no ask-all once every part has questions, and no chapter button in coaching mode", () => {
    const asked = sections.map((s) => ({ ...s, questions: ["Wat deed je?", "Waarom?"] }));
    render(<GuidedWriting sections={asked} draftMode={false} />);
    expect(screen.queryByRole("button", { name: "Stel alle vragen" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Stel het hoofdstuk op" })).toBeNull();
    expect(screen.getByRole("button", { name: "Grill me" })).toBeInTheDocument();
  });
});

describe("GuidedWriting: following up", () => {
  it("offers to follow up on a part with an answer", () => {
    render(<GuidedWriting sections={sections} draftMode={true} />);
    const more = screen.getByRole("button", { name: "Vraag door over Beginsituatie" });
    expect(more).toHaveAttribute("value", "guideFollowUp:s1");
    expect(screen.queryByRole("button", { name: "Vraag door over Opbouw van de les" })).toBeNull();
  });

  it("says how the follow-up went", () => {
    const t = nl.portfolioGuided;
    expect(guidedPending("guideFollowUp:s1", t)).toBe(t.pendingFollowUp);
    expect(guidedDone({ intent: "guideFollowUp", followUps: 2 }, t)).toBe(
      "De coach vraagt door: 2 nieuwe vragen staan onder je antwoorden.",
    );
    expect(guidedDone({ intent: "guideFollowUp", followUps: 1 }, t)).toBe(
      "De coach vraagt door: 1 nieuwe vraag staat onder je antwoorden.",
    );
    expect(guidedDone({ intent: "guideFollowUp", followUps: 0 }, t)).toBe(t.followUpNone);
  });

  it("says how a Grill me round went", () => {
    const t = nl.portfolioGuided;
    expect(guidedPending("guideGrill", t)).toBe(t.pendingGrill);
    expect(guidedDone({ intent: "guideGrill", followUps: 5 }, t)).toBe(
      "De coach stelde 5 nieuwe vragen. Beantwoord ze en druk dan weer op Grill me.",
    );
    expect(guidedDone({ intent: "guideGrill", followUps: 0 }, t)).toBe(t.grillNone);
  });
});
