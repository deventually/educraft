import { describe, expect, it, vi } from "vitest";
import { render as rtlRender, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRoutesStub } from "react-router";
import { axe } from "vitest-axe";
import { PileNeeds, PileSorted } from "~/components/portfolio/PileNeeds";
import { ToastProvider } from "~/components/Toast";

const axeOpts = { rules: { "color-contrast": { enabled: false } } };

function render(node: React.ReactNode) {
  const Stub = createRoutesStub([
    { path: "/", Component: () => <ToastProvider>{node}</ToastProvider> },
  ]);
  return rtlRender(<Stub initialEntries={["/"]} />);
}

const outcomes = [
  {
    id: "lu1",
    code: "LU1",
    title: "Doceren",
    criteria: [
      { id: "c1", text: "Je voert de les uit." },
      { id: "c2", text: "Je evalueert de les." },
    ],
  },
];

/** BDB step 4: what the form still asks for, with a request to copy for feedback. */
describe("PileNeeds", () => {
  it("lists what the form still asks for, per outcome, and offers a request only for feedback", async () => {
    const { container } = render(
      <PileNeeds
        outcomes={outcomes}
        needs={[
          { outcomeId: "lu1", line: "Feedback van studenten", feedback: true },
          { outcomeId: "lu1", line: "Opname van de les", feedback: false },
        ]}
      />,
    );
    const region = screen.getByRole("region", { name: "Dit vraagt je formulier nog" });
    const items = within(region).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent("Feedback van studenten");
    expect(items[0]).toHaveTextContent("LU1 Doceren");
    expect(within(items[1]!).queryByRole("button")).toBeNull();

    const ask = within(items[0]!).getByRole("button", {
      name: "Vraag erom: Feedback van studenten",
    });
    expect(ask).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(ask);
    expect(ask).toHaveAttribute("aria-expanded", "true");
    const letter = within(region).getByRole("textbox", {
      name: "Verzoek om feedback bij LU1 Doceren",
    }) as HTMLTextAreaElement;
    // One question per criterion, from the form: no AI.
    expect(letter.value).toContain("1. Je voert de les uit.");
    expect(letter.value).toContain("2. Je evalueert de les.");
    expect(letter.value).toContain("LU1 Doceren");
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("copies the request as the teacher edited it", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    render(
      <PileNeeds
        outcomes={outcomes}
        needs={[{ outcomeId: "lu1", line: "Feedback van studenten", feedback: true }]}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Vraag erom: Feedback van studenten" }));
    const letter = screen.getByRole("textbox", { name: "Verzoek om feedback bij LU1 Doceren" });
    await user.clear(letter);
    await user.type(letter, "Hoi klas");
    await user.click(screen.getByRole("button", { name: "Kopieer" }));
    expect(writeText).toHaveBeenCalledWith("Hoi klas");
  });

  it("says so when the form asks for nothing more", () => {
    render(<PileNeeds outcomes={outcomes} needs={[]} />);
    expect(screen.getByText("Alles wat je formulier vraagt, ligt op de stapel.")).toBeTruthy();
  });
});

describe("PileSorted", () => {
  it("folds away what is sorted, per learning outcome", async () => {
    const { container } = render(
      <PileSorted
        outcomes={outcomes}
        sorted={{
          count: 3,
          groups: [
            { outcomeId: "lu1", titles: ["Lesplan", "Dia's"] },
            { outcomeId: null, titles: ["Notities"] },
          ],
        }}
      />,
    );
    expect(screen.getByText("Ingedeeld (3 stukken)")).toBeTruthy();
    expect(screen.getByText("LU1 Doceren")).toBeTruthy();
    expect(screen.getByText("Lesplan · Dia's")).toBeTruthy();
    expect(screen.getByText("Nog bij geen criterium")).toBeTruthy();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("shows nothing on an empty pile", () => {
    const { container } = render(
      <PileSorted outcomes={outcomes} sorted={{ count: 0, groups: [] }} />,
    );
    expect(container.querySelector("details")).toBeNull();
  });
});

describe("PileNeeds in the Helder design", () => {
  it("draws the letter as a field with an edge at 3:1 (slate-400, WCAG 1.4.11)", async () => {
    render(
      <PileNeeds
        outcomes={outcomes}
        needs={[{ outcomeId: "lu1", line: "Feedback van studenten", feedback: true }]}
      />,
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Vraag erom: Feedback van studenten" }),
    );
    const letter = screen.getByRole("textbox", { name: "Verzoek om feedback bij LU1 Doceren" });
    expect(letter.className).toContain("border-slate-400");
    expect(letter.className).not.toContain("border-slate-300");
  });
});
