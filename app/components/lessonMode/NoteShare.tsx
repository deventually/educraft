/**
 * One note of last time: whether colleagues of the course see it, and a button to share it or
 * take it back (BESLUIT-2026-12-09-1). The answer comes as a toast.
 */
import { useEffect, useRef, useState } from "react";
import { useFetcher } from "react-router";
import { Button } from "~/components/ui";
import { useToast } from "~/components/Toast";
import { useT } from "~/lib/i18n/useT";

export function NoteShare({
  runId,
  note,
  text,
  shared,
}: {
  runId: string;
  note: number;
  text: string;
  shared: boolean;
}) {
  const m = useT().lessonShare;
  const { showToast } = useToast();
  const fetcher = useFetcher<{ ok: boolean }>();
  const [now, setNow] = useState(shared);
  useEffect(() => setNow(shared), [shared]);
  // Once per answer: the toast and the switch happen for each click, not each render.
  const handled = useRef<unknown>(null);
  const asked = useRef(shared);
  useEffect(() => {
    if (fetcher.state !== "idle" || !fetcher.data || handled.current === fetcher.data) return;
    handled.current = fetcher.data;
    if (fetcher.data.ok) {
      setNow(asked.current);
      showToast({ variant: "success", message: asked.current ? m.sharedToast : m.unsharedToast });
    } else showToast({ variant: "error", message: m.failed });
  }, [fetcher.state, fetcher.data, showToast, m]);
  return (
    <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs">
      {now && <span className="font-medium text-violet-700">{m.shared}</span>}
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="text-violet-700"
        // The visible words first, then which note, so speech control and screen readers agree.
        aria-label={`${now ? m.unshare : m.share}: ${text}`}
        disabled={fetcher.state !== "idle"}
        onClick={() => {
          asked.current = !now;
          fetcher.submit(
            { intent: "share-note", run: runId, note: String(note), shared: String(!now) },
            { method: "post" },
          );
        }}
      >
        {now ? m.unshare : m.share}
      </Button>
    </span>
  );
}
