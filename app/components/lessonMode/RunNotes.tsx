/** Notes during the lesson: a tap on a tag or a line of your own, with the time and phase. */
import { useId, useState } from "react";
import { Button, Card, HelpText, Input, Label } from "~/components/ui";
import { useToast } from "~/components/Toast";
import { useMethodNames } from "~/components/courses/useMethodNames";
import { clock, type LessonRun, NOTE_MAX, type RunAction } from "~/lib/lessonMode/run";
import { useT } from "~/lib/i18n/useT";

export function RunNotes({ run, dispatch }: { run: LessonRun; dispatch: (a: RunAction) => void }) {
  const m = useT().lessonMode;
  const names = useMethodNames();
  const { showToast } = useToast();
  const id = useId();
  const [draft, setDraft] = useState("");
  const save = (text: string) => {
    if (!text.trim()) return;
    dispatch({ type: "note", text });
    showToast({ variant: "success", message: m.notes.saved });
  };
  return (
    <Card className="p-4" aria-labelledby={`${id}-h`} role="region">
      <h2 id={`${id}-h`} className="font-medium text-slate-900">
        {m.notes.heading}
      </h2>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {m.notes.tags.map((tag) => (
          <Button key={tag} type="button" size="sm" variant="secondary" onClick={() => save(tag)}>
            {tag}
          </Button>
        ))}
      </div>
      <form
        className="mt-3 flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          save(draft);
          setDraft("");
        }}
      >
        <div className="min-w-0 flex-1 basis-40">
          <Label htmlFor={`${id}-note`}>{m.notes.field}</Label>
          <Input
            id={`${id}-note`}
            value={draft}
            maxLength={NOTE_MAX}
            onChange={(e) => setDraft(e.target.value)}
            aria-describedby={`${id}-hint`}
            className="mt-1"
          />
        </div>
        <Button type="submit" size="sm" variant="secondary">
          {m.notes.add}
        </Button>
      </form>
      <HelpText id={`${id}-hint`}>{m.notes.hint}</HelpText>
      {run.notes.length > 0 && (
        <ul className="mt-3 grid gap-1.5 text-sm">
          {run.notes.map((n) => (
            <li key={n.id} className="rounded-lg bg-slate-50 px-3 py-1.5">
              <span className="mr-2 text-slate-600 tabular-nums">{clock(n.at)}</span>
              {n.text}
              <span className="block text-xs text-slate-600">
                {names.method(run.phases[n.phase]?.methodId ?? "")}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
