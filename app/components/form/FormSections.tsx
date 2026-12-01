import { useEffect, useId, useRef, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import type { InputField } from "~/lib/registry/types";
import type { FormValues } from "~/lib/forms/values";
import { knownValueText } from "~/lib/forms/arrange";
import { loc } from "~/lib/i18n/localized";
import { useLocale, useT } from "~/lib/i18n/useT";
import { cn } from "~/lib/utils";
import { LIT_FIELD, useHelpLit } from "../tool/ToolHelp";

/**
 * What the app already filled in (course, profile, track, assessment model), as one line
 * with "Wijzig". Opened, the same fields render as normal controls and "Klaar" folds them
 * back. The button carries `aria-expanded` and points at the region it shows.
 */
export function KnownFields({
  fields,
  values,
  open,
  onToggle,
  children,
}: {
  fields: InputField[];
  values: FormValues;
  open: boolean;
  onToggle: () => void;
  /** The controls of `fields`, shown while open. */
  children: ReactNode;
}) {
  const t = useT();
  const locale = useLocale();
  const id = useId();
  // A help step about a field filled in here lights up the summary line.
  const lit = useHelpLit(open ? [] : fields.map((f) => f.name));
  return (
    <div
      data-help-lit={lit || undefined}
      className={cn("rounded-xl border border-slate-200 bg-white px-3 py-2.5", lit && LIT_FIELD)}
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1 text-sm text-slate-700">
          <p className="font-medium text-slate-900">{t.tool.formKnown}</p>
          {!open && (
            <p id={`${id}-summary`} className="mt-0.5 line-clamp-2">
              {fields.map((f, i) => (
                <span key={f.name}>
                  {i > 0 && " · "}
                  {loc(f.label, locale)}: {knownValueText(f, values[f.name], locale)}
                </span>
              ))}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={`${id}-fields`}
          aria-describedby={open ? undefined : `${id}-summary`}
          className="shrink-0 rounded-md px-2 py-1 text-sm font-medium text-violet-700 underline underline-offset-2 hover:text-violet-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
        >
          {open ? t.tool.formKnownDone : t.tool.formKnownEdit}
        </button>
      </div>
      <div id={`${id}-fields`} hidden={!open} className="mt-3">
        {open && children}
      </div>
    </div>
  );
}

/**
 * "Meer": the optional fields the app does not fill, behind one native disclosure. Its
 * summary names them, so nothing is hidden silently; it starts open when one already
 * holds an answer.
 */
export function MoreFields({
  fields,
  initiallyOpen,
  children,
}: {
  fields: InputField[];
  initiallyOpen: boolean;
  children: ReactNode;
}) {
  const t = useT();
  const locale = useLocale();
  // A help step about a field in here opens "Meer", so the lit field is in sight.
  const ref = useRef<HTMLDetailsElement>(null);
  const lit = useHelpLit(fields.map((f) => f.name));
  useEffect(() => {
    if (lit && ref.current) ref.current.open = true;
  }, [lit]);
  return (
    <details ref={ref} className="group" open={initiallyOpen}>
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg px-1 py-1.5 text-sm font-medium text-slate-700 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 [&::-webkit-details-marker]:hidden">
        <span>{t.tool.formMore}</span>
        <span className="min-w-0 truncate font-normal text-slate-600">
          {fields.map((f) => loc(f.label, locale)).join(", ")}
        </span>
        <ChevronDown
          className="ml-auto size-4 shrink-0 text-slate-500 transition-transform group-open:rotate-180"
          aria-hidden
        />
      </summary>
      <div className="mt-3">{children}</div>
    </details>
  );
}
