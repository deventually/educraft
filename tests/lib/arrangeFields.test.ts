import { describe, expect, it } from "vitest";
import { arrangeFields, knownValueText } from "~/lib/forms/arrange";
import { defaultValuesFor } from "~/lib/forms/values";
import type { InputField } from "~/lib/registry/types";

// Seam: the pure arrangement of a tool form (stap 1 "Rustige toolformulieren").
// What the teacher must answer is asked; what the app already filled is "known";
// the rest waits under "Meer".

const label = (en: string) => ({ nl: en, en });

const topic: InputField = {
  name: "topic",
  label: label("Topic"),
  kind: "textarea",
  required: true,
};
const tone: InputField = {
  name: "tone",
  label: label("Tone"),
  kind: "select",
  options: [
    { value: "warm", label: { nl: "Warm", en: "Warm" } },
    { value: "formal", label: { nl: "Formeel", en: "Formal" } },
  ],
};
const outcomes: InputField = {
  name: "outcomes",
  label: label("Learning outcomes"),
  kind: "textarea",
  required: true,
  prefillFromCourse: { source: "learningOutcomes" },
};
const level: InputField = {
  name: "level",
  label: label("Level"),
  kind: "select",
  placeholder: label("Choose"),
  options: [
    { value: "hbo", label: { nl: "hbo", en: "Higher professional" } },
    { value: "wo", label: { nl: "wo", en: "University" } },
  ],
  prefillFromProfile: { source: "eqf" },
};

const names = (fields: InputField[]) => fields.map((f) => f.name);

describe("arrangeFields", () => {
  const fields = [topic, tone, outcomes, level];

  it("asks the required fields and puts optional ones under Meer when nothing is known", () => {
    const arranged = arrangeFields(fields, defaultValuesFor(fields));
    expect(names(arranged.ask)).toEqual(["topic", "outcomes"]);
    expect(names(arranged.known)).toEqual([]);
    expect(names(arranged.more)).toEqual(["tone", "level"]);
  });

  it("summarises a field the app filled from the course or profile, required or not", () => {
    const values = {
      ...defaultValuesFor(fields),
      outcomes: "- Explain photosynthesis",
      level: "hbo",
    };
    const arranged = arrangeFields(fields, values);
    expect(names(arranged.known)).toEqual(["outcomes", "level"]);
    expect(names(arranged.ask)).toEqual(["topic"]);
    expect(names(arranged.more)).toEqual(["tone"]);
  });

  it("summarises the registry's own proposal for a field the app can fill", () => {
    const minutes: InputField = {
      name: "minutes",
      label: label("Minutes"),
      kind: "number",
      required: true,
      defaultValue: 90,
      prefillFromCourse: { source: "sessionMinutes" },
    };
    const size: InputField = { ...minutes, name: "size", defaultValue: undefined, min: 1 };
    const arranged = arrangeFields([minutes, size], defaultValuesFor([minutes, size]));
    expect(names(arranged.known)).toEqual(["minutes"]);
    expect(names(arranged.ask)).toEqual(["size"]);
  });

  it("never summarises a field the app cannot fill, even when it has a value", () => {
    const values = { ...defaultValuesFor(fields), topic: "Cells", tone: "formal" };
    const arranged = arrangeFields(fields, values);
    expect(names(arranged.ask)).toEqual(["topic", "outcomes"]);
    expect(names(arranged.more)).toEqual(["tone", "level"]);
  });

  it("asks a prefill field again once its value is gone", () => {
    const values = { ...defaultValuesFor(fields), outcomes: "  " };
    expect(names(arrangeFields(fields, values).ask)).toContain("outcomes");
  });

  it("keeps fields that must stay summarised there while the teacher edits them", () => {
    const values = { ...defaultValuesFor(fields), outcomes: "" };
    const arranged = arrangeFields(fields, values, { keepKnown: ["outcomes"] });
    expect(names(arranged.known)).toEqual(["outcomes"]);
    expect(names(arranged.ask)).toEqual(["topic"]);
  });

  it("leaves a field the teacher typed in where it is, even one the app could fill", () => {
    const values = { ...defaultValuesFor(fields), level: "wo" };
    const arranged = arrangeFields(fields, values, { typed: ["level"] });
    expect(names(arranged.known)).toEqual([]);
    expect(names(arranged.more)).toEqual(["tone", "level"]);
  });
});

describe("knownValueText", () => {
  it("shows a choice by its label in the teacher's language", () => {
    expect(knownValueText(level, "wo", "en")).toBe("University");
    expect(knownValueText(level, "wo", "nl")).toBe("wo");
  });

  it("shows text on one line without list dashes", () => {
    expect(knownValueText(outcomes, "- Explain A\n- Apply B", "en")).toBe("Explain A; Apply B");
  });

  it("joins the labels of a multiselect and says yes for a ticked box", () => {
    const methods: InputField = { ...tone, name: "methods", kind: "multiselect" };
    expect(knownValueText(methods, ["warm", "formal"], "en")).toBe("Warm, Formal");
    const ok: InputField = { name: "ok", label: label("OK"), kind: "boolean" };
    expect(knownValueText(ok, true, "nl")).toBe("Ja");
    expect(knownValueText(ok, true, "en")).toBe("Yes");
  });
});
