import { type RefObject, useCallback, useEffect, useRef, useState } from "react";
import { useFetcher } from "react-router";
import { useActionToast } from "~/components/Toast";

export type AutosaveState = "saved" | "waiting" | "saving" | "failed";

/**
 * Saves the chapter form by itself: a moment after the teacher stops typing, and at once when
 * focus leaves the form. It posts the whole form (the text and the guided answers beside it) as
 * `writeChapter` through a fetcher, so the page never reloads under the cursor. One save runs at
 * a time; a change made while one runs is saved right after it. A failed save keeps the text and
 * says so in a toast.
 */
export function useChapterAutosave(form: RefObject<HTMLFormElement | null>, delay: number) {
  const fetcher = useFetcher<{ ok: boolean; error?: string }>();
  useActionToast(fetcher.data, (d) => (d.ok ? null : { variant: "error", message: d.error ?? "" }));
  // Every change bumps the version; a save records which version it sent.
  const version = useRef(0);
  const sent = useRef(0);
  const [saved, setSaved] = useState(0);
  const [changed, setChanged] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const again = useRef(false);
  const busy = fetcher.state !== "idle";

  const save = useCallback(() => {
    clearTimeout(timer.current);
    if (!form.current || version.current === sent.current) return;
    if (busy) {
      again.current = true;
      return;
    }
    const fd = new FormData(form.current);
    fd.set("intent", "writeChapter");
    sent.current = version.current;
    fetcher.submit(fd, { method: "post" });
  }, [busy, fetcher, form]);

  // Read the latest save from the timer, so a pending save never posts an old closure.
  const saveRef = useRef(save);
  saveRef.current = save;

  /** Call on every change the teacher makes to the form. */
  const touch = useCallback(() => {
    version.current += 1;
    setChanged(version.current);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => saveRef.current(), delay);
  }, [delay]);

  useEffect(() => {
    if (fetcher.state !== "idle" || !fetcher.data) return;
    if (fetcher.data.ok) setSaved(sent.current);
    if (again.current) {
      again.current = false;
      saveRef.current();
    }
  }, [fetcher.state, fetcher.data]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const failed = fetcher.state === "idle" && fetcher.data?.ok === false;
  const state: AutosaveState = busy
    ? "saving"
    : failed && saved !== changed
      ? "failed"
      : saved === changed
        ? "saved"
        : "waiting";

  // Leaving the page with unsaved changes asks first.
  useEffect(() => {
    if (state === "saved") return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [state]);

  /** Whether the teacher changed anything since the last save was sent. */
  const pristine = useCallback(() => version.current === sent.current, []);

  /** The form itself was posted (a guided-writing button): it carries the current text. */
  const posted = useCallback(() => {
    clearTimeout(timer.current);
    sent.current = version.current;
    setSaved(version.current);
  }, []);

  return { state, touch, flush: save, pristine, sent: posted };
}
