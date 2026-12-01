import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "vitest-axe";
import { createRoutesStub } from "react-router";
import { StartDoors } from "~/components/start/StartDoors";

const axeOpts = { rules: { "color-contrast": { enabled: false } } };

const tools = {
  do: [
    { slug: "lesson-plan", name: { nl: "Lesplan maken", en: "Lesson plan" } },
    { slug: "think-pair-share", name: { nl: "Denken-delen-uitwisselen", en: "Think-pair-share" } },
  ],
};

function renderDoors(canDesign = true) {
  const posted: Record<string, string>[] = [];
  const action = vi.fn(async ({ request }: { request: Request }) => {
    posted.push(Object.fromEntries(await request.formData()) as Record<string, string>);
    return { ok: true };
  });
  const Stub = createRoutesStub([
    { path: "/start", action, Component: () => <StartDoors canDesign={canDesign} tools={tools} /> },
  ]);
  return { ...render(<Stub initialEntries={["/start"]} />), posted };
}

describe("StartDoors (design routes, step 5)", () => {
  it("asks where you start, with five doors and a tell box", async () => {
    const { container } = renderDoors();
    expect(
      await screen.findByRole("heading", { level: 1, name: "Waar begin je mee?" }),
    ).toBeTruthy();
    const doors = screen.getByRole("group", { name: "Kies een deur" });
    expect(
      within(doors)
        .getAllByRole("radio")
        .map((r) => r.getAttribute("value")),
    ).toEqual(["learn", "do", "assess", "material", "happening"]);
    expect(within(doors).getByRole("radio", { name: /Ik weet wat ze moeten leren/ })).toBeTruthy();
    const tell = screen.getByLabelText("Vertel wat je wilt maken") as HTMLTextAreaElement;
    expect(tell.required).toBe(true);
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("puts the doors before the tell box, so the keyboard meets them first", async () => {
    renderDoors();
    const door = await screen.findByRole("radio", { name: /Ik weet wat ze moeten leren/ });
    const tell = screen.getByLabelText("Vertel wat je wilt maken");
    expect(door.compareDocumentPosition(tell) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("gives a chosen door its own question, an example and the tools that fit", async () => {
    const user = userEvent.setup();
    const { container } = renderDoors();
    await user.click(await screen.findByRole("radio", { name: /Ik weet wat ik wil doen/ }));
    const tell = screen.getByLabelText("Vertel wat je wilt maken");
    expect(tell.getAttribute("placeholder")).toBe(
      "Welke werkvorm, leerstrategie of casus heb je in gedachten?",
    );
    expect(screen.getByText(/Bijvoorbeeld: Ik wil een rollenspel doen/)).toBeTruthy();
    const nav = screen.getByRole("navigation", { name: "Of begin met een tool" });
    expect(within(nav).getByRole("link", { name: "Lesplan maken" }).getAttribute("href")).toBe(
      "/tools/lesson-plan",
    );
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("marks the chosen door with a check, not only with colour (Helder)", async () => {
    const user = userEvent.setup();
    renderDoors();
    const door = await screen.findByRole("radio", { name: /Ik weet hoe ik toets/ });
    const card = door.closest("label") as HTMLElement;
    expect(card.querySelector("[data-check]")).toBeNull();
    await user.click(door);
    expect(card.querySelector("[data-check]")).not.toBeNull();
  });

  it("keeps the tools that fit inside the tell box, after its buttons (Helder)", async () => {
    const user = userEvent.setup();
    renderDoors();
    await user.click(await screen.findByRole("radio", { name: /Ik weet wat ik wil doen/ }));
    const nav = screen.getByRole("navigation", { name: "Of begin met een tool" });
    const submit = screen.getByRole("button", { name: "Doe een voorstel" });
    expect(submit.compareDocumentPosition(nav) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(nav.closest("form")).toBe(submit.closest("form"));
  });

  it("asks for a file only behind the material door", async () => {
    const user = userEvent.setup();
    renderDoors();
    expect(screen.queryByLabelText("Je materiaal (niet verplicht)")).toBeNull();
    await user.click(await screen.findByRole("radio", { name: /Ik heb al materiaal/ }));
    expect(screen.getByLabelText("Je materiaal (niet verplicht)")).toBeTruthy();
  });

  it("posts the story with its door", async () => {
    const user = userEvent.setup();
    const { posted } = renderDoors();
    await user.click(await screen.findByRole("radio", { name: /Ik weet hoe ik toets/ }));
    await user.type(screen.getByLabelText("Vertel wat je wilt maken"), "Een beroepsproduct.");
    await user.click(screen.getByRole("button", { name: "Doe een voorstel" }));
    await waitFor(() => expect(posted).toHaveLength(1));
    expect(posted[0]).toMatchObject({
      intent: "tell",
      door: "assess",
      text: "Een beroepsproduct.",
    });
  });

  it("shows only the doors and their tools when courses are switched off", async () => {
    const user = userEvent.setup();
    renderDoors(false);
    await user.click(await screen.findByRole("radio", { name: /Ik weet wat ik wil doen/ }));
    expect(screen.queryByLabelText("Vertel wat je wilt maken")).toBeNull();
    expect(screen.queryByRole("button", { name: "Doe een voorstel" })).toBeNull();
    expect(screen.getByRole("link", { name: "Lesplan maken" })).toBeTruthy();
  });

  it("renders in English", async () => {
    const Stub = createRoutesStub([
      {
        id: "root",
        path: "/",
        loader: () => ({ locale: "en", user: null }),
        children: [{ path: "start", Component: () => <StartDoors canDesign tools={tools} /> }],
      },
    ]);
    render(<Stub initialEntries={["/start"]} />);
    expect(
      await screen.findByRole("heading", { level: 1, name: "Where do you start?" }),
    ).toBeTruthy();
    expect(screen.getByRole("radio", { name: /I already have material/ })).toBeTruthy();
  });
});
