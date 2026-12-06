/**
 * Moving through the phases, shared by the teacher screen and the floating timer: go to a phase
 * (announced by a toast) and two minutes more for the phase that runs now.
 */
import { useToast } from "~/components/Toast";
import { useMethodNames } from "~/components/courses/useMethodNames";
import type { LessonRun, RunAction } from "~/lib/lessonMode/run";
import { fmt } from "~/lib/i18n/format";
import { useT } from "~/lib/i18n/useT";

export function usePhaseControls(
  run: LessonRun,
  dispatch: (a: RunAction) => void,
  /** The last phase has no "next" button: focus moves to its heading. */
  onLast: () => void,
) {
  const m = useT().lessonMode;
  const names = useMethodNames();
  const { showToast } = useToast();
  const go = (index: number) => {
    const to = run.phases[index];
    if (!to || index === run.current) return;
    dispatch({ type: "go", index });
    if (index === run.phases.length - 1) onLast();
    showToast({
      variant: "info",
      message: fmt(m.nextToast, { n: index + 1, name: names.method(to.methodId) }),
    });
  };
  const addTwo = () => {
    const phase = run.phases[run.current];
    if (!phase) return;
    dispatch({ type: "addMinutes", minutes: 2 });
    showToast({
      variant: "info",
      message: fmt(m.plusToast, { name: names.method(phase.methodId) }),
    });
  };
  return { go, addTwo };
}
