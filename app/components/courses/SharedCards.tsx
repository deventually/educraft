/**
 * The lessons and tests of a colleague's shared design (P28.4), each with "Kopiëren naar" a design
 * of the teacher's own (deel 5). Read only: copying never changes the colleague's design.
 */
import { useId } from "react";
import type { CopyTarget } from "~/lib/courses/cards";
import type { CourseData } from "~/lib/courses/types";
import { useT } from "~/lib/i18n/useT";
import { CopyCardForm } from "./CardActions";
import { Tag } from "./ItemCard";

export function SharedCards({ data, targets }: { data: CourseData; targets: CopyTarget[] }) {
  const t = useT();
  const c = t.courseCards;
  const id = useId();
  const cards = [
    ...data.activities.map((a) => ({
      card: a,
      kind: "activity" as const,
      label: t.courses.activities.kinds[a.kind],
    })),
    ...data.assessments.map((a) => ({
      card: a,
      kind: "assessment" as const,
      label: t.courses.assessments.kinds[a.kind],
    })),
  ];
  if (cards.length === 0) return null;
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="text-lg font-medium text-slate-900">
        {c.shared.title}
      </h2>
      <p className="mt-1 max-w-[65ch] text-sm text-slate-600">{c.shared.intro}</p>
      <ul className="mt-3 grid list-none gap-3 p-0">
        {cards.map(({ card, kind, label }) => (
          <li
            key={card.id}
            className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold tracking-wide text-slate-600 uppercase">
                {label}
              </span>
              {card.inactive && <Tag line>{c.inactive}</Tag>}
            </div>
            <h3 className="-mt-2 font-display text-lg font-semibold break-words">{card.title}</h3>
            <CopyCardForm cardId={card.id} title={card.title} kind={kind} targets={targets} />
          </li>
        ))}
      </ul>
    </section>
  );
}
