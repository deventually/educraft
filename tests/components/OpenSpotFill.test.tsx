import { describe, expect, it } from "vitest";
import { render as rtlRender, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRoutesStub } from "react-router";
import { axe } from "vitest-axe";
import { ChapterEditor } from "~/components/portfolio/ChapterEditor";

const axeOpts = { rules: { "color-contrast": { enabled: false } } };

function render(node: React.ReactNode) {
  // The chapter saves itself when focus leaves it, so the page has an action to post to.
  const Stub = createRoutesStub([
    {
      path: "/",
      Component: () => <>{node}</>,
      action: () => ({ ok: true, intent: "writeChapter" }),
    },
  ]);
  return rtlRender(<Stub initialEntries={["/"]} />);
}

const TEXT = "Ik had [aanvullen: hoeveel studenten] studenten. Daarna [aanvullen: wat ik deed].";
const REGION = { name: "Open plekken in je tekst" };

describe("ChapterEditor: open spots you click", () => {
  it("shows each open spot in its sentence, as a yellow spot to click", async () => {
    const { container } = render(<ChapterEditor outcomeId="lu1" defaultValue={TEXT} />);
    const region = screen.getByRole("region", REGION);
    const items = within(region).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent("Ik had aanvullen: hoeveel studenten studenten.");
    expect(
      within(region).getByRole("button", { name: "aanvullen: hoeveel studenten" }),
    ).toBeInTheDocument();
    expect(
      within(region).getByRole("button", { name: "aanvullen: wat ik deed" }),
    ).toBeInTheDocument();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("a click opens a field for that spot, labelled by what it asks", async () => {
    const { container } = render(<ChapterEditor outcomeId="lu1" defaultValue={TEXT} />);
    const region = screen.getByRole("region", REGION);
    expect(within(region).queryByRole("textbox")).toBeNull();
    await userEvent.click(
      within(region).getByRole("button", { name: "aanvullen: hoeveel studenten" }),
    );
    expect(within(region).getByLabelText("hoeveel studenten")).toHaveFocus();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("puts the answer in the text, then moves on to the next spot", async () => {
    render(<ChapterEditor outcomeId="lu1" defaultValue={TEXT} />);
    const region = screen.getByRole("region", REGION);
    await userEvent.click(
      within(region).getByRole("button", { name: "aanvullen: hoeveel studenten" }),
    );
    await userEvent.type(within(region).getByLabelText("hoeveel studenten"), "24");
    await userEvent.click(
      within(region).getByRole("button", { name: "Zet in mijn tekst: hoeveel studenten" }),
    );
    expect(screen.getByLabelText("Je tekst bij deze leeruitkomst")).toHaveValue(
      "Ik had 24 studenten. Daarna [aanvullen: wat ik deed].",
    );
    expect(within(region).getAllByRole("listitem")).toHaveLength(1);
    expect(within(region).getByRole("button", { name: "aanvullen: wat ik deed" })).toHaveFocus();
  });

  it("Escape closes the field and goes back to the spot", async () => {
    render(<ChapterEditor outcomeId="lu1" defaultValue={TEXT} />);
    const region = screen.getByRole("region", REGION);
    await userEvent.click(within(region).getByRole("button", { name: "aanvullen: wat ik deed" }));
    await userEvent.keyboard("{Escape}");
    expect(within(region).queryByRole("textbox")).toBeNull();
    expect(within(region).getByRole("button", { name: "aanvullen: wat ik deed" })).toHaveFocus();
  });

  it("after the last spot, puts focus back on the chapter text", async () => {
    render(<ChapterEditor outcomeId="lu1" defaultValue="Ik had [aanvullen: hoeveel] studenten." />);
    await userEvent.click(screen.getByRole("button", { name: "aanvullen: hoeveel" }));
    await userEvent.type(screen.getByLabelText("hoeveel"), "24{Enter}");
    expect(screen.queryByRole("region", REGION)).toBeNull();
    expect(screen.getByLabelText("Je tekst bij deze leeruitkomst")).toHaveFocus();
  });

  it("does not post the answers: only the chapter text is saved", async () => {
    render(<ChapterEditor outcomeId="lu1" defaultValue={TEXT} />);
    await userEvent.click(screen.getByRole("button", { name: "aanvullen: wat ik deed" }));
    expect(
      within(screen.getByRole("region", REGION)).getByLabelText("wat ik deed"),
    ).not.toHaveAttribute("name");
  });

  it("shows no list without open spots", () => {
    render(<ChapterEditor outcomeId="lu1" defaultValue="Ik had 24 studenten." />);
    expect(screen.queryByRole("region", REGION)).toBeNull();
  });
});
