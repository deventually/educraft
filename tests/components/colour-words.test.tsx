import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { axe } from "vitest-axe";
import { createRoutesStub } from "react-router";
import { TeachLesson, type TeachLessonProps } from "~/components/lessonMode/TeachLesson";
import { ColourLegend } from "~/components/lessonMode/LivePrompts";
import { Ballot } from "~/components/vote/Ballot";
import { ToastProvider } from "~/components/Toast";

// Seams: a statement's own words with the colours — typed on the teacher page, kept with the
// lesson, on the presenter screen's legend and on the class's phones. The colours stay.
const axeOpts = { rules: { "color-contrast": { enabled: false } } };
const props: TeachLessonProps = {
  course: { id: "c1", name: "Databases" },
  lesson: { id: "l1", title: "Normaliseren", methods: [{ methodId: "lecture", minutes: 20 }] },
};

let sent: Record<string, string>[] = [];
function teach() {
  const Stub = createRoutesStub([
    {
      path: "/courses/:id/lessons/:lessonId/teach",
      Component: () => (
        <ToastProvider>
          <TeachLesson {...props} />
        </ToastProvider>
      ),
      action: async ({ request }) => {
        const fd = await request.formData();
        sent.push(Object.fromEntries([...fd].map(([k, v]) => [k, String(v)])));
        return { ok: true, intent: String(fd.get("intent")) };
      },
    },
  ]);
  return render(<Stub initialEntries={["/courses/c1/lessons/l1/teach"]} />);
}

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

describe("own words with the colours", () => {
  it("are typed with a statement and shown with it, and kept with the lesson", async () => {
    const { container } = teach();
    fireEvent.click(screen.getByRole("button", { name: "Start de les" }));
    const region = screen.getByRole("region", { name: "Stellingen" });
    fireEvent.change(within(region).getByLabelText("Stelling of vraag"), {
      target: { value: "Is dit in 3NF?" },
    });
    fireEvent.click(within(region).getByText("Eigen woorden bij de kleuren"));
    fireEvent.change(within(region).getByLabelText("Bij groen"), { target: { value: "Ja" } });
    fireEvent.change(within(region).getByLabelText("Bij rood"), { target: { value: "Nee" } });
    fireEvent.click(within(region).getByRole("button", { name: "Toevoegen" }));
    expect(within(region).getByText("Groen: Ja · Oranje: Twijfel · Rood: Nee")).toBeInTheDocument();
    // The colours stay: the teacher still taps what they see.
    expect(within(region).getByRole("group", { name: "Wat zie je?" })).toBeInTheDocument();
    expect(within(region).getByLabelText("Bij groen")).toHaveValue("");
    expect((await axe(container, axeOpts)).violations).toEqual([]);

    fireEvent.click(within(region).getByRole("button", { name: /^Bewaar bij de les/ }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(JSON.parse(sent[0]?.prompt ?? "null")).toEqual({
      text: "Is dit in 3NF?",
      words: { green: "Ja", red: "Nee" },
    });
  });

  it("are on the presenter screen's legend, each with its colour's name", async () => {
    const Stub = createRoutesStub([
      { path: "/", Component: () => <ColourLegend big words={{ mixed: "Weet ik niet" }} /> },
    ]);
    render(<Stub />);
    expect(await screen.findByText("Groen: eens, ik snap het")).toBeInTheDocument();
    expect(screen.getByText("Oranje: Weet ik niet")).toBeInTheDocument();
  });

  it("are the buttons on the class's phones", async () => {
    const onChoose = vi.fn();
    const Stub = createRoutesStub([
      {
        path: "/",
        Component: () => (
          <Ballot
            question={{ id: "1:1", text: "3NF?", words: { green: "Ja", red: "Nee" } }}
            results={null}
            chosen={null}
            status={null}
            onChoose={onChoose}
          />
        ),
      },
    ]);
    render(<Stub />);
    fireEvent.click(await screen.findByRole("button", { name: "Nee" }));
    expect(onChoose).toHaveBeenCalledWith("red");
    expect(screen.getByRole("button", { name: "Twijfel" })).toBeInTheDocument();
  });
});
