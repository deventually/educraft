import type { Locale } from "~/lib/i18n";
import { loc } from "~/lib/i18n/localized";
import type { InputField } from "~/lib/registry/types";
import { defaultValuesFor, type FormValues } from "./values";

/**
 * A calm tool form (stap 1, BESLUIT-2026-11-30-1): only what the teacher must answer is
 * asked; what the app already filled from the course, profile, track or assessment model is
 * one summary line ("known"); the remaining optional fields wait under "Meer". Nothing is
 * removed: every field stays reachable and keeps its value.
 */
export interface ArrangedFields {
  ask: InputField[];
  known: InputField[];
  more: InputField[];
}

/** Whether the app can fill this field itself. */
function appFills(field: InputField): boolean {
  return Boolean(
    field.prefillFromProfile ||
      field.prefillFromCourse ||
      field.prefillFromTrack ||
      field.prefillFromAssessmentModel,
  );
}

function hasValue(value: FormValues[string] | undefined): boolean {
  if (Array.isArray(value)) return value.length > 0;
  return value !== undefined && value !== null && String(value).trim() !== "";
}

/**
 * Splits `fields` (order kept) into ask / known / more. A field is known when the app can
 * fill it and it holds a value: one it filled in, or the registry's own `defaultValue`. A field never jumps away from
 * under the cursor: `keepKnown` names fields that stay known whatever their value (the
 * teacher is editing them there), `typed` names fields the teacher answered elsewhere in
 * the form, which stay where they are.
 */
export function arrangeFields(
  fields: InputField[],
  values: FormValues,
  { keepKnown = [], typed = [] }: { keepKnown?: readonly string[]; typed?: readonly string[] } = {},
): ArrangedFields {
  const defaults = defaultValuesFor(fields);
  const out: ArrangedFields = { ask: [], known: [], more: [] };
  for (const field of fields) {
    const value = values[field.name];
    const filled =
      appFills(field) &&
      !typed.includes(field.name) &&
      hasValue(value) &&
      // The registry's own proposal counts; an implicit default (first option, 0) does not.
      (field.defaultValue !== undefined ||
        JSON.stringify(value) !== JSON.stringify(defaults[field.name]));
    if (filled || keepKnown.includes(field.name)) out.known.push(field);
    else if (field.required) out.ask.push(field);
    else out.more.push(field);
  }
  return out;
}

const YES = { nl: "Ja", en: "Yes" };
const NO = { nl: "Nee", en: "No" };

/** A known field's value as one short line of text, in the teacher's language. */
export function knownValueText(
  field: InputField,
  value: FormValues[string] | undefined,
  locale: Locale,
): string {
  const label = (v: string) => loc(field.options?.find((o) => o.value === v)?.label, locale) || v;
  if (typeof value === "boolean") return loc(value ? YES : NO, locale);
  if (Array.isArray(value))
    return value
      .filter((v): v is string => typeof v === "string")
      .map(label)
      .join(", ");
  const text = String(value ?? "");
  if (field.options) return label(text);
  return text
    .split("\n")
    .map((line) => line.replace(/^\s*[-*•]\s*/, "").trim())
    .filter(Boolean)
    .join("; ");
}

/** Whether any of `fields` holds an answer other than its plain default. */
export function holdsAnswer(fields: InputField[], values: FormValues): boolean {
  const defaults = defaultValuesFor(fields);
  return fields.some(
    (f) =>
      hasValue(values[f.name]) &&
      JSON.stringify(values[f.name]) !== JSON.stringify(defaults[f.name]),
  );
}
