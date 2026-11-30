import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createRoutesStub } from "react-router";
import { axe } from "vitest-axe";
import { AssessorRail } from "~/components/portfolio/AssessorRail";
import { criterionThreads } from "~/lib/portfolio/thread";
import type { DossierData } from "~/lib/portfolio/types";
import { C1, C2, LU, sampleDossier } from "../portfolio/fixtures";

const axeOpts = { rules: { "color-contrast": { enabled: false } } };

/** The sample dossier after the coach read the chapter: C1 shown with a quote, C2 partly. */
function reviewed(): DossierData {
  const d = sampleDossier();
  d.reviews = {
    [LU]: {
      at: Date.UTC(2026, 10, 4),
      model: "claude-sonnet-5-5",
      review: {
        overall: "Een helder begin; de beginsituatie ontbreekt nog.",
        criteria: [
          {
            criterionId: C1,
            verdict: "shown",
            quote: "Mijn les begon met een vraag.",
            strengthen: ["Noem welke vraag je stelde."],
            evidenceNeeded: [],
          },
          {
            criterionId: C2,
            verdict: "partial",
            quoteUnverified: true,
            gap: "Je noemt de beginsituatie niet.",
            strengthen: ["Beschrijf wat de studenten al wisten."],
            evidenceNeeded: ["Opname van de les"],
          },
        ],
      },
    },
  };
  return d;
}

/** The criterion cards: the list's own items, not the advice lists inside them. */
const criteria = (list: HTMLElement) =>
  within(list)
    .getAllByRole("listitem")
    .filter((li) => li.parentElement === list);

function renderRail(
  d: DossierData,
  over: Partial<Parameters<typeof AssessorRail>[0]> = {},
  action: (args: { request: Request }) => unknown = () => ({ ok: true, intent: "setStatus" }),
) {
  const outcome = d.framework.outcomes[0]!;
  const stored = d.reviews?.[LU];
  const Stub = createRoutesStub([
    {
      path: "/",
      action,
      Component: () => (
        <>
          <label htmlFor={`chapter-${LU}`}>Je tekst</label>
          <textarea id={`chapter-${LU}`} defaultValue={d.chapters[0]?.text ?? ""} />
          <AssessorRail
            dossierId="d1"
            outcomeId={LU}
            criteria={outcome.criteria}
            threads={criterionThreads(d, outcome)}
            confirmed
            hasChapter
            stored={
              stored && {
                at: stored.at,
                modelName: "Claude Sonnet 5.5",
                overall: stored.review.overall,
              }
            }
            evidenceHref="/portfolio/d1/outcome/lu?tab=evidence"
            {...over}
          />
        </>
      ),
    },
  ]);
  return render(<Stub initialEntries={["/"]} />);
}

describe("AssessorRail — the criteria through the assessor's eyes", () => {
  it("counts what the teacher marked and shows the thread of every criterion", async () => {
    const { container } = renderRail(reviewed());
    const rail = screen.getByRole("region", { name: "Door de bril van je assessor" });
    expect(within(rail).getByText("1 van 2 aangetoond")).toBeInTheDocument();
    const items = criteria(within(rail).getByRole("list", { name: "Criteria" }));
    expect(items).toHaveLength(2);
    const first = within(items[0]!);
    expect(first.getByRole("heading", { name: /^1\. De les heeft een heldere/ })).toBeVisible();
    expect(first.getByText("1 stuk")).toBeInTheDocument();
    expect(first.getByText("Staat erin")).toBeInTheDocument();
    expect(first.getByText("Aangetoond volgens de coach")).toBeInTheDocument();
    const second = within(items[1]!);
    expect(second.getByText("Ontbreekt")).toBeInTheDocument();
    expect(second.getByText("Deels aangetoond")).toBeInTheDocument();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("says the coach has not read the chapter yet", () => {
    renderRail(sampleDossier());
    expect(screen.getAllByText("Nog niet gelezen").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Laat de coach meelezen" })).toBeEnabled();
  });

  it("gives the coach's advice under the criterion: the quote, the gap and how to reach 'goed'", () => {
    renderRail(reviewed());
    const rail = within(screen.getByRole("region", { name: "Door de bril van je assessor" }));
    expect(rail.getByText("Mijn les begon met een vraag.")).toBeInTheDocument();
    expect(rail.getByRole("heading", { name: "Van aangetoond naar goed" })).toBeInTheDocument();
    expect(rail.getByText("Noem welke vraag je stelde.")).toBeInTheDocument();
    expect(rail.getByText("Je noemt de beginsituatie niet.")).toBeInTheDocument();
    expect(rail.getByText(/niet letterlijk in je hoofdstuk/)).toBeInTheDocument();
    expect(rail.getByText("Sterker: Ook per student.")).toBeInTheDocument();
    expect(rail.getByText(/Beoordeeld op .* met Claude Sonnet 5.5/)).toBeInTheDocument();
    expect(rail.getByText("Een helder begin; de beginsituatie ontbreekt nog.")).toBeInTheDocument();
  });

  it("sends a criterion without evidence to the evidence tab", () => {
    renderRail(reviewed());
    const items = criteria(screen.getByRole("list", { name: "Criteria" }));
    expect(
      within(items[1]!).getByRole("link", { name: "Bewijs toevoegen bij criterium 2" }),
    ).toHaveAttribute("href", "/portfolio/d1/outcome/lu?tab=evidence");
    expect(within(items[0]!).queryByRole("link", { name: /Bewijs toevoegen/ })).toBeNull();
  });

  it("saves the teacher's own mark with one click, without a save button", async () => {
    const posted: Record<string, FormDataEntryValue>[] = [];
    const action = vi.fn(async ({ request }: { request: Request }) => {
      posted.push(Object.fromEntries(await request.formData()));
      return { ok: true, intent: "setStatus" };
    });
    renderRail(reviewed(), {}, action);
    const one = screen.getByRole("checkbox", { name: "Ik vind dit aangetoond: criterium 1" });
    const two = screen.getByRole("checkbox", { name: "Ik vind dit aangetoond: criterium 2" });
    expect(one).toBeChecked();
    expect(two).not.toBeChecked();
    expect(two).toHaveAttribute("id", `status-${C2}`);
    expect(screen.queryByRole("button", { name: /opslaan/i })).toBeNull();

    fireEvent.click(two);
    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    expect(posted[0]).toEqual({ intent: "setStatus", criterionId: C2, status: "shown" });

    fireEvent.click(one);
    await waitFor(() => expect(action).toHaveBeenCalledTimes(2));
    expect(posted[1]).toEqual({ intent: "setStatus", criterionId: C1, status: "not-started" });
  });

  it("shows the coach's quote in the chapter text", () => {
    renderRail(reviewed());
    const text = screen.getByLabelText("Je tekst") as HTMLTextAreaElement;
    fireEvent.click(screen.getByRole("button", { name: "Laat zien in mijn tekst: criterium 1" }));
    expect(document.activeElement).toBe(text);
    expect(text.value.slice(text.selectionStart, text.selectionEnd)).toBe(
      "Mijn les begon met een vraag.",
    );
    // C2 has no quote that stands in the chapter.
    expect(
      screen.queryByRole("button", { name: "Laat zien in mijn tekst: criterium 2" }),
    ).toBeNull();
  });

  it("has one button for the coach: content and language in one read", () => {
    renderRail(sampleDossier());
    const rail = within(screen.getByRole("region", { name: "Door de bril van je assessor" }));
    expect(rail.getAllByRole("button", { name: /coach|proef/i })).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Lees proef" })).toBeNull();
    expect(screen.getByText(/inhoud en taal/)).toBeInTheDocument();
  });

  it("reads only the language before the framework is confirmed, and needs a saved chapter", () => {
    const { unmount } = renderRail(sampleDossier(), { confirmed: false });
    expect(screen.getByRole("button", { name: "Laat de coach meelezen" })).toBeEnabled();
    expect(screen.getByText(/alleen naar je taal/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /kader/i })).toBeInTheDocument();
    unmount();
    renderRail(sampleDossier(), { hasChapter: false });
    expect(screen.getByRole("button", { name: "Laat de coach meelezen" })).toBeDisabled();
  });

  it("says 'again' once only the language was read", () => {
    renderRail(sampleDossier(), { confirmed: false, proofread: true });
    expect(screen.getByRole("button", { name: "Laat de coach opnieuw meelezen" })).toBeEnabled();
  });

  it("posts the review of this outcome and says when it was made on a provisional framework", () => {
    const d = reviewed();
    renderRail(d, {
      stored: {
        at: 1,
        modelName: "Claude Sonnet 5.5",
        overall: "",
        provisional: true,
      },
    });
    const run = screen.getByRole("button", { name: "Laat de coach opnieuw meelezen" });
    const form = run.closest("form")!;
    expect(form.querySelector("input[name=intent]")).toHaveAttribute("value", "read");
    expect(form.querySelector("input[name=outcomeId]")).toHaveAttribute("value", LU);
    expect(
      screen.getByText(/Op het landelijke startpunt \(voorlopig kader\)\./),
    ).toBeInTheDocument();
  });
});
