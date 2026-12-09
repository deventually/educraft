/**
 * During the lesson: a statement added there is for this time only, until the teacher keeps
 * it with the lesson (the route's `keep-prompt`); then every next time starts with it too.
 */
import { useEffect, useRef } from "react";
import { useFetcher } from "react-router";
import { Bookmark } from "lucide-react";
import { Button } from "~/components/ui";
import { useToast } from "~/components/Toast";
import { useT } from "~/lib/i18n/useT";
import type { Prompt } from "~/lib/lessonMode/live";
import type { RunAction } from "~/lib/lessonMode/run";

export function KeepPrompt({
  prompt: p,
  methodId,
  dispatch,
}: {
  prompt: Prompt;
  methodId: string;
  dispatch: (a: RunAction) => void;
}) {
  const m = useT().lessonMode.live;
  const { showToast } = useToast();
  const fetcher = useFetcher<{ ok: boolean }>();
  const handled = useRef<unknown>(null);
  useEffect(() => {
    if (fetcher.state !== "idle" || !fetcher.data || handled.current === fetcher.data) return;
    handled.current = fetcher.data;
    if (fetcher.data.ok) {
      dispatch({ type: "kept", id: p.id });
      showToast({ variant: "success", message: m.kept });
    } else showToast({ variant: "error", message: m.keptFailed });
  }, [fetcher.state, fetcher.data, dispatch, p.id, showToast, m.kept, m.keptFailed]);

  if (p.kept)
    return (
      <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-slate-600">
        <Bookmark className="size-3.5" aria-hidden />
        {m.ofLesson}
      </span>
    );
  return (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      disabled={fetcher.state !== "idle"}
      onClick={() =>
        fetcher.submit(
          {
            intent: "keep-prompt",
            methodId,
            prompt: JSON.stringify({
              text: p.text,
              ...(p.choices ? { choices: p.choices } : {}),
              ...(p.words ? { words: p.words } : {}),
            }),
          },
          { method: "post" },
        )
      }
    >
      {m.keep}
      <span className="sr-only">: {p.text}</span>
    </Button>
  );
}
