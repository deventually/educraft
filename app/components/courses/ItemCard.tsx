/**
 * One lesson, assignment or test as a card on the design (new design, stuk 8): closed it reads
 * (what it is, its goal, its build-up), open it edits. The open part is a disclosure: a named
 * "Bewerken" button with `aria-expanded` that becomes "Sluiten", and a panel that stays mounted
 * while closed (`hidden`), so a form or a proposal keeps its state. The board keeps which cards
 * are open, so a card stays open when it moves to another week.
 */
import { createContext, type ReactNode, useContext, useId } from "react";
import { Button } from "~/components/ui";
import type { CourseData } from "~/lib/courses/types";
import { fmt } from "~/lib/i18n/format";
import { useT } from "~/lib/i18n/useT";
import { cn } from "~/lib/utils";

/** The card reads light on dark (a summative test, closed). */
const Ink = createContext(false);

export function ItemCard({
  itemId,
  title,
  eyebrow,
  tags,
  lead,
  actions,
  read,
  open,
  onToggle,
  ink = false,
  inactive = false,
  children,
}: {
  itemId: string;
  title: string;
  /** What it is: "Les", "Opdracht", "Summatief". */
  eyebrow: ReactNode;
  /** Short facts as `Tag`s next to the eyebrow. */
  tags?: ReactNode;
  /** One line under the title, such as the lesson goal. */
  lead?: ReactNode;
  /** Buttons or links next to "Bewerken", such as "Geef deze les". */
  actions?: ReactNode;
  /** What the closed card shows below its head. */
  read?: ReactNode;
  open: boolean;
  onToggle: () => void;
  /** Dark while closed, to make a summative test stand out. */
  ink?: boolean;
  /** Switched off for now (deel 5): grey and dashed, with why it does not count. */
  inactive?: boolean;
  /** The open part: the forms. */
  children: ReactNode;
}) {
  const t = useT();
  const id = useId();
  const c = t.courseCards;
  const dark = ink && !open && !inactive;
  return (
    <Ink.Provider value={dark}>
      <li
        id={`item-${itemId}`}
        className={cn(
          "scroll-mt-20 rounded-[22px] border p-4 shadow-sm sm:px-5",
          dark ? "border-slate-900 bg-slate-900 text-slate-50" : "bg-white",
          inactive && "border-dashed bg-slate-50 shadow-none",
          open
            ? "border-slate-900 shadow-md"
            : inactive
              ? "border-slate-400"
              : !dark && "border-slate-200",
        )}
      >
        <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
          <div className="flex min-w-[min(100%,16rem)] flex-1 flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "text-xs font-semibold tracking-wide uppercase",
                  dark ? "text-lime" : "text-slate-600",
                )}
              >
                {eyebrow}
              </span>
              {inactive && <Tag line>{c.inactive}</Tag>}
              {tags}
            </div>
            <h4 className="font-display text-lg font-semibold break-words">{title}</h4>
            {lead && (
              <p className={cn("text-sm", dark ? "text-slate-200" : "text-slate-600")}>{lead}</p>
            )}
            {inactive && <p className="text-xs text-slate-600">{c.inactiveHint}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {actions}
            <Button
              type="button"
              size="sm"
              variant="secondary"
              aria-expanded={open}
              aria-controls={`${id}-edit`}
              onClick={onToggle}
              className={dark ? "border-lime bg-lime text-lime-ink hover:border-lime-deep" : ""}
            >
              {open ? t.courseTools.card.close : t.courses.edit}
              <span className="sr-only">: {title}</span>
            </Button>
          </div>
        </div>
        {read}
        <div id={`${id}-edit`} hidden={!open} className="mt-5 grid gap-5">
          {children}
        </div>
      </li>
    </Ink.Provider>
  );
}

/** A short fact on a card, as a pill; `line` draws only its edge (an outcome). */
export function Tag({ line = false, children }: { line?: boolean; children: ReactNode }) {
  const dark = useContext(Ink);
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold",
        dark
          ? "bg-white/15 text-slate-50"
          : line
            ? "border border-slate-400 bg-white text-slate-700"
            : "bg-slate-100 text-slate-700",
      )}
    >
      {children}
    </span>
  );
}

/** "Workshop: <name>" on a card that came into the course with a workshop (deel 6). */
export function BlockTag({ data, blockId }: { data: CourseData; blockId?: string }) {
  const p = useT().coursePlace;
  const block = blockId ? data.blocks?.find((b) => b.id === blockId) : undefined;
  return block ? <Tag>{fmt(p.block, { name: block.name })}</Tag> : null;
}
