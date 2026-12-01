/**
 * Before the lesson: what the teacher kept the last time they gave it (step L3). Their own
 * notes, what stayed mostly red and the phases that ran over; advice, nothing changes by itself.
 */
import { Card } from "~/components/ui";
import { useMethodNames } from "~/components/courses/useMethodNames";
import { followUps, type LessonLook } from "~/lib/lessonMode/look";
import { fmt } from "~/lib/i18n/format";
import { useLocale, useT } from "~/lib/i18n/useT";

export function LastTime({ look, at }: { look: LessonLook; at: string }) {
  const m = useT().lessonMode.last;
  const locale = useLocale();
  const names = useMethodNames();
  const { red, over } = followUps(look);
  // Kept notes never change order, and two may read the same: the place is part of the key.
  const notes = look.notes.map((text, place) => ({ text, key: `${place}:${text}` }));
  const planned = look.phases.reduce((n, p) => n + p.plan, 0);
  const date = new Date(at).toLocaleDateString(locale === "nl" ? "nl-NL" : "en-GB", {
    day: "numeric",
    month: "long",
  });
  return (
    <Card className="mt-6 p-6 sm:p-7" role="region" aria-labelledby="last-time">
      <h2
        id="last-time"
        className="font-display text-lg font-semibold tracking-tight text-slate-900"
      >
        {fmt(m.heading, { date })}
      </h2>
      <p className="mt-1 text-sm text-slate-700">
        {fmt(m.used, { used: look.minutes, plan: planned })}
      </p>
      {over.length > 0 && (
        <ul className="mt-2 grid gap-1 text-sm text-slate-700">
          {over.map((o) => (
            <li key={o.methodId}>{fmt(m.over, { name: names.method(o.methodId), n: o.by })}</li>
          ))}
        </ul>
      )}
      {red.length > 0 && (
        <>
          <h3 className="mt-3 text-sm font-medium text-slate-800">{m.red}</h3>
          <ul className="mt-1 list-disc pl-5 text-sm text-slate-700">
            {red.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </>
      )}
      {look.notes.length > 0 && (
        <>
          <h3 className="mt-3 text-sm font-medium text-slate-800">{m.notes}</h3>
          <ul className="mt-1 list-disc pl-5 text-sm text-slate-700">
            {notes.map((n) => (
              <li key={n.key}>{n.text}</li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}
