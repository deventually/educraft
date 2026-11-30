import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { createRoutesStub } from "react-router";
import { axe } from "vitest-axe";
import { ToastProvider } from "~/components/Toast";
import { ChapterEditor } from "~/components/portfolio/ChapterEditor";
import { GuidedWriting } from "~/components/portfolio/GuidedWriting";
import type { GuidedSectionView } from "~/lib/portfolio/guided";
import { C2 } from "../portfolio/fixtures";

const axeOpts = { rules: { "color-contrast": { enabled: false } } };

const sections: GuidedSectionView[] = [
  {
    id: "s1",
    title: "Beginsituatie",
    criterionIds: [C2],
    fromOutline: true,
    n: 1,
    covers: [2],
    questions: ["Welke groep had je?"],
    answers: [""],
    drafted: false,
  },
];

type Posted = Record<string, FormDataEntryValue>;

/** The editor beside a stand-in for the server, whose saved text a button can change. */
function renderEditor(
  respond: (fields: Posted) => unknown = () => ({ ok: true, intent: "writeChapter" }),
) {
  const posted: Posted[] = [];
  const action = vi.fn(async ({ request }: { request: Request }) => {
    const fields = Object.fromEntries(await request.formData());
    posted.push(fields);
    return respond(fields);
  });
  function Page() {
    const [saved, setSaved] = useState("Mijn les begon.");
    return (
      <ToastProvider>
        <button type="button" onClick={() => setSaved((s) => `${s}\n\nEen nieuwe alinea.`)}>
          Server schrijft
        </button>
        <ChapterEditor outcomeId="lu1" defaultValue={saved} saveDelay={10}>
          <GuidedWriting sections={sections} draftMode={false} />
        </ChapterEditor>
      </ToastProvider>
    );
  }
  const Stub = createRoutesStub([{ path: "/", Component: Page, action }]);
  return { ...render(<Stub initialEntries={["/"]} />), action, posted };
}

const chapter = () =>
  screen.getByLabelText("Je tekst bij deze leeruitkomst") as HTMLTextAreaElement;

describe("ChapterEditor: the chapter saves itself", () => {
  it("has no save button, and says everything is saved", async () => {
    const { container } = renderEditor();
    expect(screen.queryByRole("button", { name: "Hoofdstuk opslaan" })).toBeNull();
    expect(screen.getByText("Alles is bewaard.")).toBeInTheDocument();
    // A screen reader hears the state with the text field, not after every pause.
    expect(chapter()).toHaveAccessibleDescription(/Alles is bewaard\./);
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("saves the text and the answers beside it a moment after typing stops", async () => {
    const { action, posted } = renderEditor();
    fireEvent.change(chapter(), { target: { value: "Mijn les begon met een vraag." } });
    expect(screen.getByText("Nog niet bewaard.")).toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox", { name: "Welke groep had je?" }), {
      target: { value: "Tweedejaars." },
    });
    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    expect(posted[0]).toMatchObject({
      intent: "writeChapter",
      outcomeId: "lu1",
      text: "Mijn les begon met een vraag.",
      "answer:s1": "Tweedejaars.",
    });
    expect(await screen.findByText("Alles is bewaard.")).toBeInTheDocument();
  });

  it("saves at once when the teacher leaves the text field", async () => {
    const { action } = renderEditor();
    const text = chapter();
    fireEvent.change(text, { target: { value: "Nieuw." } });
    fireEvent.blur(text);
    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
  });

  it("says when saving failed, and keeps the text", async () => {
    renderEditor(() => ({ ok: false, error: "Er ging iets mis." }));
    fireEvent.change(chapter(), { target: { value: "Niet kwijt." } });
    expect(await screen.findByText(/Niet bewaard\./)).toBeInTheDocument();
    expect(await screen.findByText("Er ging iets mis.")).toBeInTheDocument();
    expect(chapter()).toHaveValue("Niet kwijt.");
  });

  it("takes a paragraph the server wrote, but never over the teacher's own unsaved typing", async () => {
    renderEditor();
    fireEvent.click(screen.getByRole("button", { name: "Server schrijft" }));
    expect(chapter()).toHaveValue("Mijn les begon.\n\nEen nieuwe alinea.");

    fireEvent.change(chapter(), { target: { value: "Eigen tekst, nog niet bewaard." } });
    fireEvent.click(screen.getByRole("button", { name: "Server schrijft" }));
    expect(chapter()).toHaveValue("Eigen tekst, nog niet bewaard.");
  });
});
