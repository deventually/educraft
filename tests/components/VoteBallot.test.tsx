import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRoutesStub } from "react-router";
import { axe } from "vitest-axe";
import { Ballot, type BallotProps } from "~/components/vote/Ballot";

// Seam: the ballot a student sees on their phone — by role and label, as a screen reader hears it.
const question = { id: "2:1", text: "Water kookt bij 100 graden." };

function renderBallot(props: Partial<BallotProps> = {}) {
  const onChoose = props.onChoose ?? vi.fn();
  const all: BallotProps = {
    question,
    results: null,
    chosen: null,
    status: null,
    onChoose,
    ...props,
  };
  const Stub = createRoutesStub([{ path: "/", Component: () => <Ballot {...all} /> }]);
  return { ...render(<Stub initialEntries={["/"]} />), onChoose };
}

describe("Ballot", () => {
  it("asks the statement with three choices in words, not colour alone", async () => {
    renderBallot();
    const group = await screen.findByRole("group", { name: question.text });
    expect(group).toBeTruthy();
    for (const name of ["Eens, ik snap het", "Twijfel", "Oneens, ik snap het niet"]) {
      expect(screen.getByRole("button", { name })).toBeTruthy();
    }
    expect(screen.getByText("Anoniem: LimeOnIt bewaart niet wie wat stemt.")).toBeTruthy();
  });

  it("hands the chosen colour on", async () => {
    const { onChoose } = renderBallot();
    await userEvent.click(await screen.findByRole("button", { name: "Twijfel" }));
    expect(onChoose).toHaveBeenCalledWith("mixed");
  });

  it("marks the student's own vote and says it is in", async () => {
    renderBallot({ chosen: "red", status: "ok" });
    const red = await screen.findByRole("button", { name: "Oneens, ik snap het niet" });
    expect(red.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "Twijfel" }).getAttribute("aria-pressed")).toBe(
      "false",
    );
    expect(screen.getByRole("status").textContent).toContain("Je stem is binnen.");
  });

  it("asks the student to wait while no statement is up", async () => {
    renderBallot({ question: null });
    expect((await screen.findByRole("status")).textContent).toContain("Wacht even");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("shows the totals in words once the teacher shows them", async () => {
    renderBallot({ results: { green: 3, mixed: 1, red: 0 } });
    const list = await screen.findByRole("list", { name: "Uitslag" });
    expect(list.textContent).toContain("Eens, ik snap het: 3 (75%)");
    expect(list.textContent).toContain("Oneens, ik snap het niet: 0 (0%)");
    expect(screen.getByText("4 stemmen")).toBeTruthy();
  });

  it("has no axe violations, with and without results", async () => {
    const { container, unmount } = renderBallot({ chosen: "green", status: "ok" });
    await screen.findByRole("group");
    expect((await axe(container)).violations).toEqual([]);
    unmount();
    const shown = renderBallot({ results: { green: 1, mixed: 0, red: 1 } });
    await screen.findByRole("list");
    expect((await axe(shown.container)).violations).toEqual([]);
  });
});

describe("Ballot with own answers", () => {
  const own = { id: "4:1", text: "Klopt dit?", choices: ["Ja", "Nee"] };

  it("offers the teacher's answers with a letter, and hands the place on", async () => {
    const { onChoose } = renderBallot({ question: own });
    expect(await screen.findByRole("button", { name: "Ja" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Twijfel" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Nee" }));
    expect(onChoose).toHaveBeenCalledWith("1");
  });

  it("shows the totals per answer, with its letter", async () => {
    const { container } = renderBallot({ question: own, results: { "0": 3, "1": 1 } });
    const list = await screen.findByRole("list", { name: "Uitslag" });
    expect(list.textContent).toContain("A. Ja: 3 (75%)");
    expect((await axe(container)).violations).toEqual([]);
  });
});
