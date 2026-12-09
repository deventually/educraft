/**
 * Before the lesson: the notes colleagues who give this course shared when they gave it, with
 * their name, group and date (BESLUIT-2026-12-09-1). Advice; nothing changes by itself.
 */
import { useId } from "react";
import { Card } from "~/components/ui";
import { fmt } from "~/lib/i18n/format";
import { useT } from "~/lib/i18n/useT";
import { useDay } from "./KeptVotes";

export interface ColleagueTime {
  author: string;
  label?: string;
  at: string;
  notes: string[];
}

export function ColleagueNotes({ colleagues }: { colleagues: ColleagueTime[] }) {
  const m = useT().lessonShare;
  const id = useId();
  const day = useDay();
  // Kept times never change order, and two may look alike: the place is part of each key.
  const times = colleagues.map((c, place) => ({
    ...c,
    key: `${place}:${c.at}`,
    lines: c.notes.map((text, i) => ({ text, key: `${i}:${text}` })),
  }));
  return (
    <Card className="mt-6 p-6 sm:p-7" role="region" aria-labelledby={`${id}-h`}>
      <h2
        id={`${id}-h`}
        className="font-display text-lg font-semibold tracking-tight text-slate-900"
      >
        {m.colleagues}
      </h2>
      <p className="mt-1 text-sm text-slate-700">{m.colleaguesHint}</p>
      {times.map((c) => (
        <section key={c.key} className="mt-4">
          <h3 className="text-sm font-medium text-slate-800">
            {c.label
              ? fmt(m.colleagueTime, { author: c.author, label: c.label, date: day(c.at) })
              : fmt(m.colleagueTimeNoLabel, { author: c.author, date: day(c.at) })}
          </h3>
          <ul className="mt-1 list-disc pl-5 text-sm text-slate-700">
            {c.lines.map((n) => (
              <li key={n.key}>{n.text}</li>
            ))}
          </ul>
        </section>
      ))}
    </Card>
  );
}
