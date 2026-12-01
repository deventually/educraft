import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "vitest-axe";
import { createRoutesStub } from "react-router";
import { CoherencePanel } from "~/components/portfolio/CoherencePanel";
import { ToastProvider } from "~/components/Toast";
import { LU, sampleDossier } from "../portfolio/fixtures";

const axeOpts = { rules: { "color-contrast": { enabled: false } } };
const ID = "dossier-1";
const LU2 = "00000000-0000-4000-8000-000000000002";
const outcomes = [
  ...sampleDossier().framework.outcomes,
  { id: LU2, code: "LU3", title: "Ontwerpen", criteria: [], requiredEvidence: [] },
];

const found = {
  ok: true,
  dropped: 1,
  findings: [
    {
      kind: "contradiction",
      title: "Hoe groot is klas 2B?",
      explain: "De ene keer 28, de andere keer 32 studenten.",
      quotes: [
        { outcomeId: LU, text: "Klas 2B telt 28 studenten." },
        { outcomeId: LU2, text: "een groep van 32 studenten" },
      ],
    },
  ],
};

function renderPanel(ready = true, result: unknown = found) {
  const action = vi.fn(() => Promise.resolve(result));
  const Stub = createRoutesStub([
    {
      path: `/portfolio/${ID}`,
      Component: () => (
        <ToastProvider>
          <CoherencePanel dossierId={ID} outcomes={outcomes} ready={ready} />
        </ToastProvider>
      ),
    },
    { path: `/portfolio/${ID}/coherence`, action },
  ]);
  return { ...render(<Stub initialEntries={[`/portfolio/${ID}`]} />), action };
}

describe("CoherencePanel (BDB/BKE step 7, de rode draad)", () => {
  it("offers one button, and says why it waits with fewer than two chapters", async () => {
    const { container } = renderPanel(false);
    const region = screen.getByRole("region", { name: "De rode draad" });
    expect(within(region).getByRole("button", { name: "Zoek tegenstrijdigheden" })).toBeDisabled();
    expect(region).toHaveTextContent("zodra minstens twee hoofdstukken tekst hebben");
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("shows each finding with the quotes in the chapters' words and a way to each chapter", async () => {
    const { container, action } = renderPanel();
    await userEvent.click(screen.getByRole("button", { name: "Zoek tegenstrijdigheden" }));
    const list = await screen.findByRole("list", { name: "Wat LimeOnIt vond" });
    expect(action).toHaveBeenCalledTimes(1);
    const item = within(list).getByRole("listitem");
    expect(
      within(item).getByRole("heading", { name: /Hoe groot is klas 2B\?/ }),
    ).toBeInTheDocument();
    expect(item).toHaveTextContent("Spreekt elkaar tegen");
    expect(item).toHaveTextContent("De ene keer 28, de andere keer 32 studenten.");
    expect(item).toHaveTextContent("Klas 2B telt 28 studenten.");
    expect(within(item).getByRole("link", { name: "Naar LU1 Doceren" })).toHaveAttribute(
      "href",
      `/portfolio/${ID}/outcome/${LU}`,
    );
    expect(within(item).getByRole("link", { name: "Naar LU3 Ontwerpen" })).toBeInTheDocument();
    expect(screen.getByText(/1 punt liet LimeOnIt weg/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Zoek opnieuw" })).toBeInTheDocument();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("keeps focus on the button while it searches, and does not search twice", async () => {
    let finish: (v: unknown) => void = () => {};
    const { action } = renderPanel(true, new Promise((r) => (finish = r)));
    const button = screen.getByRole("button", { name: "Zoek tegenstrijdigheden" });
    await userEvent.click(button);
    const busy = await screen.findByRole("button", { name: "LimeOnIt leest je hele dossier…" });
    expect(busy).not.toBeDisabled();
    expect(busy).toHaveAttribute("aria-disabled", "true");
    expect(busy).toHaveFocus();
    await userEvent.click(busy);
    finish(found);
    await screen.findByRole("list", { name: "Wat LimeOnIt vond" });
    expect(action).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Zoek opnieuw" })).toHaveFocus();
  });

  it("says so plainly when nothing was found", async () => {
    renderPanel(true, { ok: true, dropped: 0, findings: [] });
    await userEvent.click(screen.getByRole("button", { name: "Zoek tegenstrijdigheden" }));
    const region = screen.getByRole("region", { name: "De rode draad" });
    expect(await within(region).findByText(/Geen tegenstrijdigheden gevonden/)).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Wat LimeOnIt vond" })).not.toBeInTheDocument();
  });

  it("reports a failure through a toast and shows no findings", async () => {
    renderPanel(true, { ok: false, error: "Dat lukte niet. Probeer het straks opnieuw." });
    await userEvent.click(screen.getByRole("button", { name: "Zoek tegenstrijdigheden" }));
    expect(
      await screen.findByText("Dat lukte niet. Probeer het straks opnieuw."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Wat LimeOnIt vond" })).not.toBeInTheDocument();
  });
});
