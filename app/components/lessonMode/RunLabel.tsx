/**
 * Before the lesson: who this time is for, e.g. "batch 1" (BESLUIT-2026-12-08-1). Free text in
 * the address, no group to manage. The labels used before are one tap, and so are the other
 * labels of this lesson that run in this browser now: each has its own run.
 */
import { useEffect, useId, useState } from "react";
import { Form, Link } from "react-router";
import { Button, Card, HelpText, Input, Label } from "~/components/ui";
import { LABEL_MAX } from "~/lib/lessonMode/label";
import { useT } from "~/lib/i18n/useT";
import { runKey } from "./useLessonRun";

/** The teacher page of a lesson, for a label or for none. */
function teachHref(courseId: string, lessonId: string, label: string | null) {
  const path = `/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/teach`;
  return label ? `${path}?${new URLSearchParams({ label })}` : path;
}

/** The labels (null: none) of this lesson with a run kept in this browser, other than `label`. */
function useOtherRuns(courseId: string, lessonId: string, label: string | null) {
  const [others, setOthers] = useState<(string | null)[]>([]);
  useEffect(() => {
    const base = runKey(courseId, lessonId);
    const found: (string | null)[] = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key || (key !== base && !key.startsWith(`${base}:`))) continue;
        const other = key === base ? null : decodeURIComponent(key.slice(base.length + 1));
        if (other === label) continue;
        const stage = (JSON.parse(localStorage.getItem(key) ?? "null") as { stage?: string })
          ?.stage;
        if (stage === "running" || stage === "done") found.push(other);
      }
    } catch {
      // Blocked storage: nothing else is kept here either.
    }
    setOthers(found.sort((a, b) => (a ?? "").localeCompare(b ?? "")));
  }, [courseId, lessonId, label]);
  return others;
}

export function RunLabel({
  courseId,
  lessonId,
  label,
  labels,
}: {
  courseId: string;
  lessonId: string;
  label: string | null;
  labels: string[];
}) {
  const m = useT().lessonLabel;
  const id = useId();
  const others = useOtherRuns(courseId, lessonId, label);
  const link = (l: string | null) => (
    <Link
      to={teachHref(courseId, lessonId, l)}
      aria-current={l === label ? "true" : undefined}
      className="inline-flex min-h-9 items-center rounded-full border border-slate-300 px-3.5 text-sm font-semibold text-slate-900 hover:border-slate-900 aria-[current=true]:border-slate-900 aria-[current=true]:bg-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
    >
      {l ?? m.none}
    </Link>
  );
  return (
    <Card role="region" aria-labelledby={`${id}-h`} className="mt-6 grid gap-4 p-6 sm:p-7">
      <h2
        id={`${id}-h`}
        className="font-display text-lg font-semibold tracking-tight text-slate-900"
      >
        {m.heading}
      </h2>
      <Form method="get" className="grid gap-1.5">
        <Label htmlFor={`${id}-label`}>{m.field}</Label>
        <div className="flex flex-wrap gap-2">
          <Input
            id={`${id}-label`}
            name="label"
            defaultValue={label ?? ""}
            maxLength={LABEL_MAX}
            autoComplete="off"
            aria-describedby={`${id}-hint`}
            className="w-auto min-w-0 flex-[999_1_200px]"
          />
          <Button type="submit" variant="secondary">
            {m.choose}
          </Button>
        </div>
        <HelpText id={`${id}-hint`}>{m.hint}</HelpText>
      </Form>
      {(labels.length > 0 || label) && (
        <div className="grid gap-2">
          <h3 id={`${id}-before`} className="text-sm font-medium text-slate-800">
            {m.before}
          </h3>
          <ul aria-labelledby={`${id}-before`} className="flex flex-wrap gap-2">
            {[...labels, null].map((l) => (
              <li key={l ?? ""}>{link(l)}</li>
            ))}
          </ul>
        </div>
      )}
      {others.length > 0 && (
        <div className="grid gap-2">
          <h3 id={`${id}-others`} className="text-sm font-medium text-slate-800">
            {m.running}
          </h3>
          <ul aria-labelledby={`${id}-others`} className="flex flex-wrap gap-2">
            {others.map((l) => (
              <li key={l ?? ""}>{link(l)}</li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
