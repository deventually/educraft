import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { axe } from "vitest-axe";
import { createRoutesStub } from "react-router";
import { TeachLesson, type TeachLessonProps } from "~/components/lessonMode/TeachLesson";
import { ToastProvider } from "~/components/Toast";

// Seam: statements prepared before the lesson are kept with the lesson (the route's action),
// so every next time and every group starts with them; one added during the lesson is not.
const axeOpts = { rules: { "color-contrast": { enabled: false } } };
const props: TeachLessonProps = {
  course: { id: "c1", name: "Databases" },
  lesson: {
    id: "l1",
    title: "Normaliseren",
    methods: [
      { methodId: "retrieval-quiz", minutes: 10 },
      {
        methodId: "lecture",
        minutes: 20,
        prompts: [
          { text: "Een sleutel is uniek." },
          { text: "Klopt dit?", choices: ["Ja", "Nee"] },
        ],
      },
    ],
  },
};

let sent: { intent: string; prompts?: unknown; methodId?: string; prompt?: unknown }[] = [];
function teach(extra: Partial<TeachLessonProps> = {}, ok = true) {
  const Stub = createRoutesStub([
    {
      path: "/courses/:id/lessons/:lessonId/teach",
      Component: () => (
        <ToastProvider>
          <TeachLesson {...props} {...extra} />
        </ToastProvider>
      ),
      action: async ({ request }) => {
        const fd = await request.formData();
        const intent = String(fd.get("intent"));
        sent.push(
          intent === "keep-prompt"
            ? {
                intent,
                methodId: String(fd.get("methodId")),
                prompt: JSON.parse(String(fd.get("prompt"))),
              }
            : { intent, prompts: JSON.parse(String(fd.get("prompts"))) },
        );
        return { ok, intent };
      },
    },
  ]);
  return render(<Stub initialEntries={["/courses/c1/lessons/l1/teach"]} />);
}

const open = (n: number) =>
  fireEvent.click(screen.getAllByText(/Stellingen klaarzetten/)[n] as HTMLElement);

beforeEach(() => {
  localStorage.clear();
  sent = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(null, { status: 503 })),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("statements prepared with the lesson", () => {
  it("are there before the lesson, from the lesson itself", async () => {
    const { container } = teach();
    expect(screen.getByText("Stellingen klaarzetten (0)")).toBeInTheDocument();
    expect(screen.getByText("Stellingen klaarzetten (2)")).toBeInTheDocument();
    open(1);
    expect(screen.getByText("1. Een sleutel is uniek.")).toBeInTheDocument();
    expect(screen.getAllByText(/bewaart LimeOnIt bij de les/)[1]).toBeInTheDocument();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("are kept with the lesson when one is added or taken away", async () => {
    teach();
    open(0);
    fireEvent.change(screen.getAllByLabelText("Stelling of vraag")[0]!, {
      target: { value: "Wat is een sleutel?" },
    });
    fireEvent.click(screen.getAllByRole("button", { name: "Toevoegen" })[0]!);
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toEqual({
      intent: "save-prompts",
      prompts: [
        { methodId: "retrieval-quiz", prompts: [{ text: "Wat is een sleutel?" }] },
        {
          methodId: "lecture",
          prompts: [
            { text: "Een sleutel is uniek." },
            { text: "Klopt dit?", choices: ["Ja", "Nee"] },
          ],
        },
      ],
    });
    expect(await screen.findByText("Bewaard bij de les.")).toBeInTheDocument();

    open(1);
    fireEvent.click(screen.getByRole("button", { name: /^Weghalen.*Een sleutel is uniek/ }));
    await waitFor(() => expect(sent).toHaveLength(2));
    const second = sent[1]?.prompts as { prompts: unknown[] }[] | undefined;
    expect(second?.[1]?.prompts).toEqual([{ text: "Klopt dit?", choices: ["Ja", "Nee"] }]);
  });

  it("say so when the lesson could not keep them", async () => {
    teach({}, false);
    open(0);
    fireEvent.change(screen.getAllByLabelText("Stelling of vraag")[0]!, {
      target: { value: "Wat is een sleutel?" },
    });
    fireEvent.click(screen.getAllByRole("button", { name: "Toevoegen" })[0]!);
    expect(
      await screen.findByText("Niet bewaard bij de les. Je wijziging geldt alleen voor deze keer."),
    ).toBeInTheDocument();
    expect(screen.getByText("Stellingen klaarzetten (1)")).toBeInTheDocument();
  });

  it("are in the lesson once it runs, and one added then stays with this time", async () => {
    teach();
    fireEvent.click(screen.getByRole("button", { name: "Start de les" }));
    fireEvent.click(screen.getByRole("button", { name: /Volgende/ }));
    const region = screen.getByRole("region", { name: "Stellingen" });
    expect(within(region).getByText("1. Een sleutel is uniek.")).toBeInTheDocument();
    expect(within(region).getAllByText("Hoort bij de les")).toHaveLength(2);
    fireEvent.change(within(region).getByLabelText("Stelling of vraag"), {
      target: { value: "Alleen voor nu" },
    });
    fireEvent.click(within(region).getByRole("button", { name: "Toevoegen" }));
    expect(within(region).getByText("3. Alleen voor nu")).toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 20));
    expect(sent).toEqual([]);
  });

  it("can keep one added during the lesson with the lesson after all", async () => {
    const { container } = teach();
    fireEvent.click(screen.getByRole("button", { name: "Start de les" }));
    const region = screen.getByRole("region", { name: "Stellingen" });
    fireEvent.change(within(region).getByLabelText("Stelling of vraag"), {
      target: { value: "Werkt goed" },
    });
    fireEvent.click(within(region).getByRole("button", { name: "Toevoegen" }));
    const keep = within(region).getByRole("button", { name: /^Bewaar bij de les.*Werkt goed/ });
    expect((await axe(container, axeOpts)).violations).toEqual([]);
    fireEvent.click(keep);
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toEqual({
      intent: "keep-prompt",
      methodId: "retrieval-quiz",
      prompt: { text: "Werkt goed" },
    });
    expect(await within(region).findByText("Hoort bij de les")).toBeInTheDocument();
    expect(within(region).queryByRole("button", { name: /^Bewaar bij de les/ })).toBeNull();
  });

  it("says so when one added during the lesson could not be kept", async () => {
    teach({}, false);
    fireEvent.click(screen.getByRole("button", { name: "Start de les" }));
    const region = screen.getByRole("region", { name: "Stellingen" });
    fireEvent.change(within(region).getByLabelText("Stelling of vraag"), {
      target: { value: "Werkt goed" },
    });
    fireEvent.click(within(region).getByRole("button", { name: "Toevoegen" }));
    fireEvent.click(within(region).getByRole("button", { name: /^Bewaar bij de les/ }));
    expect(
      await screen.findByText("Niet bewaard bij de les. Je wijziging geldt alleen voor deze keer."),
    ).toBeInTheDocument();
    expect(within(region).getByRole("button", { name: /^Bewaar bij de les/ })).toBeInTheDocument();
  });
});
