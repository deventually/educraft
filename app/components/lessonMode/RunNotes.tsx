/** Notes during the lesson: a tap on a tag or a line of your own, with the time and phase. */
import { useId, useState } from "react";
import { Button, Card, HelpText, Label, Textarea } from "~/components/ui";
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
    <Card className="flex flex-col gap-4 p-6 sm:p-7" aria-labelledby={`${id}-h`} role="region">
      <h2
        id={`${id}-h`}
        className="font-display text-lg font-semibold tracking-tight text-slate-900"
      >
        {m.notes.heading}
      </h2>
      <div className="flex flex-wrap gap-1.5">
        {m.notes.tags.map((tag) => (
          <Button
            key={tag}
            type="button"
            size="sm"
            variant="ghost"
            className="bg-slate-100 font-medium text-slate-800 hover:bg-slate-200"
            onClick={() => save(tag)}
          >
            {tag}
          </Button>
        ))}
      </div>
      <form
        className="flex flex-col gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          save(draft);
          setDraft("");
        }}
      >
        <Label htmlFor={`${id}-note`}>{m.notes.field}</Label>
        <Textarea
          id={`${id}-note`}
          rows={3}
          value={draft}
          maxLength={NOTE_MAX}
          onChange={(e) => setDraft(e.target.value)}
          aria-describedby={`${id}-hint`}
        />
        <Button type="submit" size="sm" variant="secondary" className="mt-1 self-start">
          {m.notes.add}
        </Button>
        <HelpText id={`${id}-hint`}>{m.notes.hint}</HelpText>
      </form>
      {run.notes.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {run.notes.map((n) => (
            <li key={n.id} className="rounded-[14px] bg-slate-100 px-3.5 py-3 text-sm">
              <span className="block text-xs text-slate-600">
                <span className="mr-2 tabular-nums">{clock(n.at)}</span>
                {names.method(run.phases[n.phase]?.methodId ?? "")}
              </span>
              {n.text}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
