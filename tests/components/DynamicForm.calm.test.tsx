import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRoutesStub } from "react-router";
import { useState } from "react";
import { axe } from "vitest-axe";
import { DynamicForm, defaultValuesFor, type FormValues } from "~/components/DynamicForm";
import type { InputField } from "~/lib/registry/types";

// Seam: the rendered tool form, as a teacher sees it (stap 1 "Rustige toolformulieren").
// No root loader, so the form speaks Dutch (the default locale).

const axeOpts = { rules: { "color-contrast": { enabled: false } } };

const topic: InputField = {
  name: "topic",
  label: { nl: "Onderwerp", en: "Topic" },
  kind: "text",
  required: true,
};
const outcomes: InputField = {
  name: "outcomes",
  label: { nl: "Leeruitkomsten", en: "Learning outcomes" },
  kind: "textarea",
  required: true,
  prefillFromCourse: { source: "learningOutcomes" },
};
const wishes: InputField = {
  name: "wishes",
  label: { nl: "Extra wensen", en: "Extra wishes" },
  kind: "textarea",
};

function renderForm(fields: InputField[], start: FormValues = {}) {
  function Form() {
    const [values, setValues] = useState<FormValues>({ ...defaultValuesFor(fields), ...start });
    return (
      <DynamicForm
        fields={fields}
        values={values}
        onChange={(name, v) => setValues((prev) => ({ ...prev, [name]: v }))}
      />
    );
  }
  const Stub = createRoutesStub([{ path: "/", Component: Form }]);
  return render(<Stub />);
}

const moreOf = () => screen.getByText("Meer").closest("details") as HTMLDetailsElement;

describe("DynamicForm, calm", () => {
  it("asks only the required fields and keeps optional ones closed under Meer", async () => {
    const { container } = renderForm([topic, wishes]);
    expect(screen.getByRole("textbox", { name: /Onderwerp/ })).toBeInTheDocument();
    expect(moreOf().open).toBe(false);
    expect(within(moreOf()).getByLabelText("Extra wensen")).toBeInTheDocument();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("names what waits under Meer, so nothing is hidden silently", () => {
    renderForm([topic, wishes]);
    expect(within(moreOf()).getByText("Extra wensen", { selector: "summary *" })).toBeTruthy();
  });

  it("has no Meer when every field is asked", () => {
    renderForm([topic]);
    expect(screen.queryByText("Meer")).toBeNull();
  });

  it("opens Meer when an optional field already holds an answer", () => {
    renderForm([topic, wishes], { wishes: "Met humor" });
    expect(moreOf().open).toBe(true);
  });

  it("shows what the app filled in as one line, editable after Wijzig", async () => {
    const user = userEvent.setup();
    const { container } = renderForm([topic, outcomes], { outcomes: "- Uitleggen\n- Toepassen" });
    expect(screen.getByText(/Uitleggen; Toepassen/)).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: /Leeruitkomsten/ })).toBeNull();
    expect((await axe(container, axeOpts)).violations).toEqual([]);

    const change = screen.getByRole("button", { name: "Wijzig" });
    expect(change).toHaveAttribute("aria-expanded", "false");
    await user.click(change);
    const field = screen.getByRole("textbox", { name: /Leeruitkomsten/ });
    expect(screen.getByRole("button", { name: "Klaar" })).toHaveAttribute("aria-expanded", "true");

    // Emptied while editing, it stays where the teacher is typing.
    await user.clear(field);
    expect(screen.getByRole("textbox", { name: /Leeruitkomsten/ })).toHaveFocus();
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("keeps a field the teacher types in where it is, even one the app could fill", async () => {
    const user = userEvent.setup();
    const subject: InputField = {
      name: "subject",
      label: { nl: "Vak", en: "Subject" },
      kind: "text",
      required: true,
      prefillFromProfile: { source: "domain" },
    };
    renderForm([subject]);
    await user.type(screen.getByRole("textbox", { name: /Vak/ }), "Biologie");
    expect(screen.getByRole("textbox", { name: /Vak/ })).toHaveValue("Biologie");
    expect(screen.queryByRole("button", { name: "Wijzig" })).toBeNull();
  });
});
