/**
 * Before the lesson: how the other groups did the last time they had it (BESLUIT-2026-12-08-1).
 * Per group what the class voted and what stayed mostly red, to see whether something is hard
 * for every group (change the lesson) or for one (follow that group up). Advice, nothing changes.
 */
import { useId } from "react";
import { Card } from "~/components/ui";
import type { KeptTime } from "~/lib/lessonMode/history";
import { followUps } from "~/lib/lessonMode/look";
import { fmt } from "~/lib/i18n/format";
import { useT } from "~/lib/i18n/useT";
import { KeptVotes, useDay, votedOn } from "./KeptVotes";

export function OtherGroups({ others }: { others: KeptTime[] }) {
  const t = useT();
  const m = t.lessonLabel;
  const id = useId();
  const day = useDay();
  return (
    <Card className="mt-6 p-6 sm:p-7" role="region" aria-labelledby={`${id}-h`}>
      <h2
        id={`${id}-h`}
        className="font-display text-lg font-semibold tracking-tight text-slate-900"
      >
        {m.others}
      </h2>
      {others.map((o, i) => {
        const voted = votedOn(o.look);
        const { red } = followUps(o.look);
        return (
          <section key={o.label ?? ""} className="mt-4">
            <h3 id={`${id}-${i}`} className="text-sm font-semibold text-slate-900">
              {fmt(m.otherTime, { label: o.label ?? m.none, date: day(o.at) })}
            </h3>
            {voted.length > 0 && <KeptVotes statements={voted} labelId={`${id}-${i}`} />}
            {red.length > 0 && (
              <p className="mt-1 text-sm text-slate-700">
                {t.lessonMode.last.red} {red.join("; ")}
              </p>
            )}
          </section>
        );
      })}
    </Card>
  );
}
