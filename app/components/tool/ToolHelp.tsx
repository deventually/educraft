import {
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { HelpCircle } from "lucide-react";
import type { ToolHelpView } from "~/lib/help/toolHelp";
import type { LocalizedText } from "~/lib/i18n/localized";
import { HelpContext, type HelpState, type HelpTab } from "./ToolHelpContext";
import { fmt } from "~/lib/i18n/format";
import { useT } from "~/lib/i18n/useT";
import type { Tool } from "~/lib/registry/types";
import { cn } from "~/lib/utils";
import { ToolHelpPanel } from "./ToolHelpPanel";

/**
 * The help on a tool page (new design, stuk 3): one button "Hoe werkt dit?" opens a panel
 * beside the form with Stappen, Wel en niet and Onderbouwing. Picking a step lights up the
 * fields it is about; a "?" by a field opens the panel at that field's step.
 *
 * The panel stands where the results go when the workspace has a results column
 * (`useHelpBeside`, in FormResultLayout), and otherwise beside the workspace (`HelpFrame`).
 * Outside a tool page there is no provider, and every hook here does nothing.
 */

export function ToolHelpProvider({
  tool,
  help,
  verbatim,
  children,
}: {
  tool: Tool;
  help: ToolHelpView;
  verbatim: { name: LocalizedText; text: string }[];
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<HelpTab>("steps");
  const [step, setStep] = useState<number | null>(null);
  const [beside, setBeside] = useState(0);
  const focusStep = useRef<number | null>(null);
  const button = useRef<HTMLButtonElement | null>(null);

  const stepOf = useCallback(
    (field: string) => help.steps.findIndex((s) => s.fields.some((f) => f.name === field)),
    [help],
  );
  const close = useCallback(() => {
    setOpen(false);
    button.current?.focus();
  }, []);
  const registerBeside = useCallback(() => {
    setBeside((n) => n + 1);
    return () => setBeside((n) => n - 1);
  }, []);

  const lit = useMemo(() => {
    const current = open && tab === "steps" && step !== null ? help.steps[step] : undefined;
    return new Set(current?.fields.map((f) => f.name) ?? []);
  }, [open, tab, step, help]);

  const value: HelpState = {
    tool,
    help,
    verbatim,
    open,
    toggle: () => setOpen((o) => !o),
    close,
    tab,
    setTab,
    step,
    pickStep: (index) => setStep((s) => (s === index ? null : index)),
    ask: (field) => {
      const index = stepOf(field);
      if (index === -1) return;
      focusStep.current = index;
      setOpen(true);
      setTab("steps");
      setStep(index);
    },
    stepOf,
    lit,
    focusStep,
    button,
    beside,
    registerBeside,
  };
  return <HelpContext.Provider value={value}>{children}</HelpContext.Provider>;
}

/** The "Hoe werkt dit?" button in the tool header. Lime with `aria-expanded` when open. */
export function HelpToggle({ compact = false }: { compact?: boolean }) {
  const t = useT();
  const help = useContext(HelpContext);
  if (!help) return null;
  return (
    <button
      ref={help.button}
      type="button"
      onClick={help.toggle}
      aria-expanded={help.open}
      aria-controls={help.open ? "tool-help" : undefined}
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2 motion-reduce:transition-none",
        compact ? "h-8 px-3 text-xs" : "h-9 px-3.5 text-sm",
        help.open
          ? "border-lime-deep bg-lime text-lime-ink"
          : "border-slate-400 bg-white text-slate-900 hover:border-slate-900",
      )}
    >
      <HelpCircle className="size-4" aria-hidden />
      {t.toolHelp.open}
    </button>
  );
}

/**
 * For a workspace with a results column: the panel to show at the top of that column while
 * the help is open (null otherwise). Registering tells `HelpFrame` not to place it as well.
 */
export function useHelpBeside(): ReactNode {
  const help = useContext(HelpContext);
  const register = help?.registerBeside;
  useEffect(() => register?.(), [register]);
  return help?.open ? <ToolHelpPanel /> : null;
}

/**
 * Around the workspace: the panel beside it on a wide screen and above it on a narrow one,
 * unless the workspace shows it in its own results column. The workspace keeps its place in
 * the tree whatever happens, so a chat or half-filled form is never remounted.
 */
export function HelpFrame({ fill = false, children }: { fill?: boolean; children: ReactNode }) {
  const help = useContext(HelpContext);
  const aside = Boolean(help?.open && help.beside === 0);
  return (
    <div
      className={cn(
        fill && "flex min-h-0 flex-1 flex-col",
        aside && "grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]",
      )}
    >
      {aside ? (
        <div className="min-w-0 lg:sticky lg:top-3 lg:col-start-2 lg:row-start-1 lg:max-h-[calc(100dvh-5.5rem-1px)] lg:self-start lg:overflow-y-auto">
          <ToolHelpPanel />
        </div>
      ) : null}
      <div
        className={cn(
          "min-w-0",
          fill && "flex min-h-0 flex-1 flex-col",
          aside && "lg:col-start-1 lg:row-start-1",
        )}
      >
        {children}
      </div>
    </div>
  );
}

/** Whether a step has lit up any of these fields. */
export function useHelpLit(names: readonly string[]): boolean {
  const help = useContext(HelpContext);
  return Boolean(help && names.some((n) => help.lit.has(n)));
}

/**
 * A lit field: a stripe on the left and a soft lime fill, so it shows without colour too
 * (also in forced-colours mode, where the border stays). Its content does not move.
 */
export const LIT_FIELD =
  "-ml-3 rounded-r-lg border-l-4 border-violet-600 bg-lime-soft pl-2 transition-colors motion-reduce:transition-none";

/** For one form field: whether it is lit, and the "?" that asks about it (if a step names it). */
export function useHelpField(name: string, label: string) {
  const help = useContext(HelpContext);
  const t = useT();
  const lit = Boolean(help?.lit.has(name));
  const ask =
    help && help.stepOf(name) !== -1 ? (
      <button
        type="button"
        onClick={() => help.ask(name)}
        aria-label={fmt(t.toolHelp.ask, { field: label })}
        className="inline-grid size-6 shrink-0 place-items-center rounded-full border border-slate-400 bg-white text-xs font-semibold text-slate-700 hover:border-slate-900 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-600"
      >
        <span aria-hidden>?</span>
      </button>
    ) : null;
  return { lit, ask };
}
