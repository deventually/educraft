import { useContext, useEffect, useId, useRef, type ReactNode } from "react";
import { Link } from "react-router";
import { Check, ChevronDown, ExternalLink, Info, X } from "lucide-react";
import { Markdown } from "~/components/Markdown";
import { fmt } from "~/lib/i18n/format";
import { loc } from "~/lib/i18n/localized";
import { useLocale, useT } from "~/lib/i18n/useT";
import { modeOf } from "~/lib/registry/modes";
import { cn } from "~/lib/utils";
import { HelpContext, type HelpState, type HelpTab } from "./ToolHelpContext";

type T = ReturnType<typeof useT>;

const TABS: { id: HelpTab; label: (t: T) => string }[] = [
  { id: "steps", label: (t) => t.toolHelp.tabSteps },
  { id: "does", label: (t) => t.toolHelp.tabDoes },
  { id: "why", label: (t) => t.toolHelp.tabWhy },
];

/** The help panel itself (design "Help"): a labelled region, never modal, never a focus trap. */
export function ToolHelpPanel() {
  const help = useContext(HelpContext);
  const t = useT();
  const locale = useLocale();
  const headingId = useId();
  if (!help) return null;
  const tagline = modeOf(help.tool).fillsHeight ? loc(help.tool.tagline, locale) : null;

  return (
    <section
      id="tool-help"
      aria-labelledby={headingId}
      className="flex flex-col overflow-hidden rounded-[22px] border border-slate-200 bg-white shadow-sm [&_.md]:text-sm!"
    >
      <div className="flex items-start gap-3 px-5 pt-5 pb-3">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-slate-600">
            {t.toolHelp.eyebrow}
          </p>
          <h2 id={headingId} className="mt-1 font-display text-xl font-semibold text-slate-900">
            {t.toolHelp.open}
          </h2>
        </div>
        <button
          type="button"
          onClick={help.close}
          aria-label={t.toolHelp.close}
          className="grid size-9 shrink-0 place-items-center rounded-full text-slate-700 hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-600"
        >
          <X className="size-5" aria-hidden />
        </button>
      </div>
      {tagline && <p className="px-5 pb-3 text-sm leading-relaxed text-slate-700">{tagline}</p>}

      <fieldset className="min-w-0 px-4 pb-3">
        <legend className="sr-only">{t.toolHelp.parts}</legend>
        <div className="inline-flex max-w-full flex-wrap gap-1 rounded-full bg-slate-100 p-1">
          {TABS.map((tab) => {
            const on = help.tab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={on}
                onClick={() => help.setTab(tab.id)}
                className={cn(
                  "min-h-8 rounded-full px-3 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 motion-reduce:transition-none",
                  on ? "bg-white text-slate-900 shadow-sm" : "text-slate-700 hover:text-slate-900",
                )}
              >
                {tab.label(t)}
              </button>
            );
          })}
        </div>
      </fieldset>

      {help.tab === "steps" && <Steps help={help} t={t} />}
      {help.tab === "does" && <DoesAndNot help={help} t={t} />}
      {help.tab === "why" && <Rationale help={help} t={t} />}

      <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-slate-200 px-5 py-3">
        <Link
          to={`/help/${help.tool.id}`}
          target="_blank"
          rel="noreferrer"
          aria-label={`${t.toolHelp.fullHelp}${t.toolHelp.newTab}`}
          className="inline-flex min-h-6 items-center gap-1.5 text-sm font-semibold text-violet-600 hover:underline"
        >
          {t.toolHelp.fullHelp}
          <ExternalLink className="size-4" aria-hidden />
        </Link>
        <span className="text-xs text-slate-600">{t.toolHelp.formStays}</span>
      </div>
    </section>
  );
}

function Steps({ help, t }: { help: HelpState; t: T }) {
  const base = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  // A "?" by a field asked for this step: it gets the focus once it shows.
  useEffect(() => {
    const index = help.focusStep.current;
    if (index === null || index !== help.step) return;
    help.focusStep.current = null;
    refs.current[index]?.focus();
  });

  // The lit field comes into view beside the panel; on a narrow screen the page stays put.
  useEffect(() => {
    const first = [...help.lit][0];
    if (!first || !window.matchMedia?.("(min-width: 64rem)").matches) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // After this commit: a "Meer" that holds the field opens in the same one.
    const frame = requestAnimationFrame(() =>
      document
        .querySelector(`[data-help-field="${first}"]`)
        ?.scrollIntoView?.({ block: "nearest", behavior: reduce ? "auto" : "smooth" }),
    );
    return () => cancelAnimationFrame(frame);
  }, [help.lit]);

  return (
    <div className="px-3 pb-3">
      <p className="px-2 pb-2 text-xs text-slate-600">{t.toolHelp.stepsHint}</p>
      <ol className="space-y-1">
        {help.help.steps.map((step, i) => {
          const on = help.step === i;
          const detailId = `${base}-${i}`;
          return (
            <li key={step.title}>
              <button
                ref={(el) => {
                  refs.current[i] = el;
                }}
                type="button"
                aria-expanded={on}
                aria-controls={detailId}
                onClick={() => help.pickStep(i)}
                className={cn(
                  "flex w-full items-start gap-3 rounded-2xl border px-2.5 py-2 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 motion-reduce:transition-none",
                  on ? "border-lime-deep bg-lime-soft" : "border-transparent hover:bg-slate-50",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold",
                    on ? "bg-lime text-lime-ink" : "bg-slate-100 text-slate-700",
                  )}
                >
                  {i + 1}
                </span>
                <span className="min-w-0 pt-0.5 text-sm font-semibold text-slate-900">
                  {step.title}
                </span>
              </button>
              <div id={detailId} hidden={!on} className="pr-2 pb-2 pl-11 text-sm">
                {step.detail && <Markdown>{step.detail}</Markdown>}
                {step.fields.length > 0 && (
                  <p className="mt-1.5 text-xs font-medium text-slate-700">
                    {fmt(t.toolHelp.inForm, { fields: step.fields.map((f) => f.label).join(", ") })}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function TickList({ items, yes }: { items: string[]; yes: boolean }) {
  const Icon = yes ? Check : X;
  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2 text-sm">
          <Icon
            className={cn("mt-1 size-4 shrink-0", yes ? "text-violet-600" : "text-red-600")}
            aria-hidden
          />
          <Markdown>{item}</Markdown>
        </li>
      ))}
    </ul>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-2.5">
      <h3 className="font-display text-base font-semibold text-slate-900">{title}</h3>
      {children}
    </div>
  );
}

function DoesAndNot({ help, t }: { help: HelpState; t: T }) {
  const { does, doesNot, tips } = help.help;
  return (
    <div className="space-y-5 px-5 pb-5">
      {does.length > 0 && (
        <Block title={t.toolHelp.does}>
          <TickList items={does} yes />
        </Block>
      )}
      {doesNot.length > 0 && (
        <Block title={t.toolHelp.doesNot}>
          <TickList items={doesNot} yes={false} />
        </Block>
      )}
      {tips.length > 0 && (
        <Block title={t.toolHelp.tips}>
          <ul className="list-disc space-y-1.5 pl-5 text-sm">
            {tips.map((tip) => (
              <li key={tip}>
                <Markdown>{tip}</Markdown>
              </li>
            ))}
          </ul>
        </Block>
      )}
    </div>
  );
}

function Rationale({ help, t }: { help: HelpState; t: T }) {
  const locale = useLocale();
  const { tool, verbatim } = help;
  const a = tool.attribution;
  return (
    <div className="space-y-5 px-5 pb-5 text-sm">
      <Block title={loc(tool.theory.name, locale)}>
        <p className="leading-relaxed text-slate-700">{loc(tool.theory.summary, locale)}</p>
        {tool.theory.keyCitations.length > 0 && (
          <ul className="flex flex-wrap gap-1.5">
            {tool.theory.keyCitations.map((c) => (
              <li
                key={c}
                className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700"
              >
                {c}
              </li>
            ))}
          </ul>
        )}
      </Block>
      <Block title={t.tool.source}>
        <p className="leading-relaxed text-slate-700">
          {a.original ? (
            <>
              {t.tool.sourceOriginal}: <em>{a.source ? loc(a.source, locale) : "LimeOnIt"}</em>.{" "}
              {a.license}.
            </>
          ) : (
            <>
              <em>{a.chapterTitle}</em> — {a.authors}. {a.bookTitle} ({a.editor}, {a.year}).{" "}
              {a.sourcePages}. {a.license}.
            </>
          )}
          {a.evaluatedWith
            ? ` ${fmt(t.tool.evaluatedWith, { model: loc(a.evaluatedWith, locale) })}`
            : ""}
        </p>
        {a.adapted && (
          <p className="flex items-start gap-1.5 text-amber-800">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
            {a.adaptation ? loc(a.adaptation, locale) : t.tool.adaptedNotice}
          </p>
        )}
        {a.improvedAfter && (
          <p className="text-slate-700">
            {fmt(t.tool.improvedAfter, { date: a.improvedAfter.date })}{" "}
            {loc(a.improvedAfter.summary, locale)}
          </p>
        )}
        {verbatim.length > 0 && (
          <details className="group">
            <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded-full border border-slate-400 px-3 py-1 text-sm font-medium text-slate-900 hover:border-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 [&::-webkit-details-marker]:hidden">
              {t.toolHelp.viewOriginal}
              <ChevronDown className="size-4 group-open:rotate-180" aria-hidden />
            </summary>
            <div className="mt-2 space-y-3">
              {verbatim.map((v) => (
                <div key={loc(v.name, locale)}>
                  {verbatim.length > 1 && (
                    <p className="text-xs font-semibold text-slate-600">{loc(v.name, locale)}</p>
                  )}
                  <pre className="mt-1 max-h-72 overflow-auto whitespace-pre-wrap rounded-lg bg-slate-900 p-3 text-xs leading-relaxed text-slate-100">
                    {v.text}
                  </pre>
                </div>
              ))}
            </div>
          </details>
        )}
      </Block>
    </div>
  );
}
