/**
 * Before the lesson, a statement added or taken away is kept with the lesson's design (the
 * route's `save-prompts`), so every next time and every group starts with it. The run changes
 * at once; the lesson follows, and a toast says whether it did.
 */
import { useCallback, useEffect, useRef } from "react";
import { useFetcher } from "react-router";
import { useToast } from "~/components/Toast";
import { useT } from "~/lib/i18n/useT";
import { preparedOf } from "~/lib/lessonMode/prepared";
import { type LessonRun, type RunAction, runReducer } from "~/lib/lessonMode/run";

export function usePrepared(run: LessonRun, dispatch: (a: RunAction) => void) {
  const m = useT().lessonMode.live;
  const { showToast } = useToast();
  // One fetcher for the whole lesson: a later save carries every phase, so it may cancel one.
  const fetcher = useFetcher<{ ok: boolean }>();
  const handled = useRef<unknown>(null);
  useEffect(() => {
    if (fetcher.state !== "idle" || !fetcher.data || handled.current === fetcher.data) return;
    handled.current = fetcher.data;
    showToast(
      fetcher.data.ok
        ? { variant: "success", message: m.kept }
        : { variant: "error", message: m.keptFailed },
    );
  }, [fetcher.state, fetcher.data, showToast, m.kept, m.keptFailed]);

  return useCallback(
    (action: RunAction) => {
      // Everything prepared here is part of the lesson.
      const a = action.type === "prompt" ? { ...action, kept: true } : action;
      dispatch(a);
      const next = runReducer(run, a);
      if (next === run) return;
      fetcher.submit(
        { intent: "save-prompts", prompts: JSON.stringify(preparedOf(next)) },
        { method: "post" },
      );
    },
    [run, dispatch, fetcher],
  );
}
