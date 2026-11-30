/** After the lesson: planned against used per phase, and the notes. Kept only on this device. */
import { Button, Card } from "~/components/ui";
import { useToast } from "~/components/Toast";
import { useMethodNames } from "~/components/courses/useMethodNames";
import { clock, type LessonRun } from "~/lib/lessonMode/run";
import { fmt } from "~/lib/i18n/format";
import { useT } from "~/lib/i18n/useT";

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
  const m = useT().lessonMode;
  const d = m.done;
  const names = useMethodNames();
  const { showToast } = useToast();
  const planned = run.phases.reduce((n, p) => n + p.plan, 0);
  const read = run.live.prompts.filter((p) => p.first);
  return (
    <Card className="mt-4 p-4">
      <h2 tabIndex={-1} data-focus-target className="font-medium text-slate-900">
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
      <h3 className="mt-4 text-sm font-medium text-slate-800">{m.notes.heading}</h3>
      {run.notes.length ? (
        <ul className="mt-1 grid gap-1 text-sm">
          {run.notes.map((n) => (
            <li key={n.id}>
              <span className="mr-2 text-slate-600 tabular-nums">{clock(n.at)}</span>
              {n.text}
            </li>
          ))}
        </ul>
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
