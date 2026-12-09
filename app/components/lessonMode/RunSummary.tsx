/**
 * After the lesson: planned against used per phase, what the teacher saw and the notes. "Bewaar
 * bij de les" keeps it with the lesson (step L3) and clears it from this device. Notes the
 * teacher ticks are shared with colleagues of the course (BESLUIT-2026-12-09-1); none by default.
 */
import { useEffect, useId, useRef, useState } from "react";
import { useFetcher } from "react-router";
import { Button, Card } from "~/components/ui";
import { useToast } from "~/components/Toast";
import { useMethodNames } from "~/components/courses/useMethodNames";
import { lookOf } from "~/lib/lessonMode/look";
import { clock, type LessonRun } from "~/lib/lessonMode/run";
import { fmt } from "~/lib/i18n/format";
import { useT } from "~/lib/i18n/useT";
import { LIME_BUTTON } from "./buttons";
import { KeptVotes, votedOn } from "./KeptVotes";

const mins = (seconds: number) => Math.round(seconds / 60);

export function RunSummary({
  run,
  resume,
  clear,
}: {
  run: LessonRun;
  resume: () => void;
  clear: () => void;
}) {
  const t = useT();
  const m = t.lessonMode;
  const d = m.done;
  const names = useMethodNames();
  const { showToast } = useToast();
  const planned = run.phases.reduce((n, p) => n + p.plan, 0);
  const read = run.live.prompts.filter((p) => p.first);
  const voted = votedOn(lookOf(run));
  const fetcher = useFetcher<{ ok: boolean }>();
  const s = t.lessonShare;
  const id = useId();
  // Which notes (by place) colleagues of the course will see: none until the teacher ticks one.
  const [share, setShare] = useState<number[]>([]);
  const tick = (place: number, on: boolean) =>
    setShare((now) =>
      (on ? [...now, place] : now.filter((p) => p !== place)).sort((a, b) => a - b),
    );
  const busy = fetcher.state !== "idle";
  // Once per answer: the toast and the clearing happen for each save, not each render.
  const handled = useRef<unknown>(null);
  useEffect(() => {
    if (fetcher.state !== "idle" || !fetcher.data || handled.current === fetcher.data) return;
    handled.current = fetcher.data;
    if (fetcher.data.ok) {
      clear();
      showToast({ variant: "success", message: d.saved });
    } else showToast({ variant: "error", message: d.saveFailed });
  }, [fetcher.state, fetcher.data, clear, showToast, d.saved, d.saveFailed]);
  return (
    <Card className="mt-6 p-6 sm:p-7">
      <h2
        tabIndex={-1}
        data-focus-target
        className="font-display text-lg font-semibold tracking-tight text-slate-900"
      >
        {d.heading}
      </h2>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-slate-600">
            <tr>
              <th scope="col" className="py-1 pr-3 font-medium">
                {d.phase}
              </th>
              <th scope="col" className="py-1 pr-3 font-medium">
                {d.planned}
              </th>
              <th scope="col" className="py-1 font-medium">
                {d.used}
              </th>
            </tr>
          </thead>
          <tbody>
            {run.phases.map((p) => (
              <tr key={p.methodId} className="border-t border-slate-200">
                <th scope="row" className="py-1 pr-3 font-normal text-slate-800">
                  {names.method(p.methodId)}
                </th>
                <td className="py-1 pr-3">{fmt(m.minutes, { n: p.plan })}</td>
                <td className="py-1">{fmt(m.minutes, { n: mins(p.used) })}</td>
              </tr>
            ))}
            <tr className="border-t border-slate-300 font-medium">
              <th scope="row" className="py-1 pr-3 text-slate-800">
                {d.total}
              </th>
              <td className="py-1 pr-3">{fmt(m.minutes, { n: planned })}</td>
              <td className="py-1">{fmt(m.minutes, { n: mins(run.elapsed) })}</td>
            </tr>
          </tbody>
        </table>
      </div>
      {read.length > 0 && (
        <>
          <h3 className="mt-4 text-sm font-medium text-slate-800">{m.live.heading}</h3>
          <ul className="mt-1 grid gap-1 text-sm">
            {read.map((p) => (
              <li key={p.id}>
                {p.text}
                <span className="block text-slate-600">
                  {p.first && p.again
                    ? fmt(m.live.readAgain, {
                        first: m.live.readings[p.first],
                        again: m.live.readings[p.again].toLowerCase(),
                      })
                    : p.first && m.live.readings[p.first]}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      {voted.length > 0 && (
        <>
          <h3 id="run-voted" className="mt-4 text-sm font-medium text-slate-800">
            {t.lessonLabel.voted}
          </h3>
          <KeptVotes statements={voted} labelId="run-voted" />
        </>
      )}
      <h3 className="mt-4 text-sm font-medium text-slate-800">{m.notes.heading}</h3>
      {run.notes.length ? (
        <fieldset className="mt-1" aria-describedby={`${id}-share-hint`}>
          <legend className="text-sm text-slate-700">{s.pick}</legend>
          <p id={`${id}-share-hint`} className="text-sm text-slate-600">
            {s.pickHint}
          </p>
          <ul className="mt-2 grid gap-1.5 text-sm">
            {run.notes.map((n, place) => (
              <li key={n.id}>
                <label className="flex min-h-6 items-start gap-2">
                  <input
                    type="checkbox"
                    className="mt-0.5 size-4 accent-violet-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
                    checked={share.includes(place)}
                    onChange={(e) => tick(place, e.target.checked)}
                  />
                  <span>
                    <span className="mr-2 text-slate-600 tabular-nums">{clock(n.at)}</span>
                    {n.text}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      ) : (
        <p className="mt-1 text-sm text-slate-600">{d.noNotes}</p>
      )}
      <p className="mt-3 text-sm text-slate-600">{d.keep}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="secondary" onClick={resume}>
          {d.resume}
        </Button>
        <Button
          type="button"
          size="sm"
          className={LIME_BUTTON}
          disabled={busy}
          onClick={() =>
            fetcher.submit(
              {
                intent: "save-run",
                look: JSON.stringify(lookOf(run)),
                share: JSON.stringify(share),
              },
              { method: "post" },
            )
          }
        >
          {busy ? d.saving : d.save}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => {
            clear();
            showToast({ variant: "success", message: d.cleared });
          }}
        >
          {d.clear}
        </Button>
      </div>
    </Card>
  );
}
