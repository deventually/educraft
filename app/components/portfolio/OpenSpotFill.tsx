import { useEffect, useId, useState } from "react";
import { Button, Input, Label } from "~/components/ui";
import { useToast } from "~/components/Toast";
import { fmt } from "~/lib/i18n/format";
import { useT } from "~/lib/i18n/useT";
import { markerQuestion, markersIn, spotContext } from "~/lib/portfolio/openSpots";

/**
 * Every open spot of the chapter in its own sentence, as a yellow spot to click (BDB/BKE step 2):
 * a click opens a field for it, labelled by what it asks, and the answer takes the marker's place
 * in the text. Only the editor's text changes; the chapter then saves itself. The fields have no
 * name, so they never post. After a spot, focus goes to the next spot, and after the last to
 * `doneFocusId` (the chapter text) rather than to the page. Escape closes the field.
 */
export function OpenSpotFill({
  text,
  onFill,
  doneFocusId,
}: {
  text: string;
  onFill: (index: number, answer: string) => void;
  doneFocusId: string;
}) {
  const t = useT().portfolioVoice.spots;
  const { showToast } = useToast();
  const base = useId();
  const [open, setOpen] = useState<number | null>(null);
  const [focusTo, setFocusTo] = useState<string | null>(null);
  const markers = markersIn(text);
  const fieldId = (i: number) => `${base}-field-${i}`;
  const spotId = (i: number) => `${base}-spot-${i}`;

  useEffect(() => {
    if (focusTo === null) return;
    document.getElementById(focusTo)?.focus();
    setFocusTo(null);
  });

  if (markers.length === 0) return null;
  const openSpot = (i: number) => {
    setOpen(i);
    setFocusTo(fieldId(i));
  };
  const close = (i: number) => {
    setOpen(null);
    setFocusTo(spotId(i));
  };
  const fill = (i: number) => {
    const el = document.getElementById(fieldId(i)) as HTMLInputElement | null;
    if (!el?.value.trim()) return;
    onFill(i, el.value);
    setOpen(null);
    // The filled spot leaves the list, so the next one now has this index.
    setFocusTo(markers.length > 1 ? spotId(Math.min(i, markers.length - 2)) : doneFocusId);
    showToast({ variant: "success", message: t.filled });
  };
  return (
    <section
      aria-labelledby={`${base}-title`}
      className="rounded-xl border border-slate-200 bg-slate-50 p-3"
    >
      <h4 id={`${base}-title`} className="text-sm font-medium text-slate-900">
        {t.title}
      </h4>
      <p className="mt-1 text-sm text-slate-700">{t.intro}</p>
      <ol className="mt-2 space-y-2">
        {markers.map((m, i) => {
          // A bare marker ([invullen], TODO) asks nothing in words: ask what belongs there.
          const q = markerQuestion(m) === m ? t.generic : markerQuestion(m);
          const ctx = spotContext(text, i);
          // The same marker twice gets its occurrence: a filled spot leaves the others' fields.
          const nth = markers.slice(0, i).filter((x) => x === m).length;
          return (
            <li key={`${m}#${nth}`} className="text-sm text-slate-800">
              {ctx?.before}
              {open === i ? (
                <span className="my-1 flex flex-wrap items-center gap-2">
                  <Label htmlFor={fieldId(i)} className="sr-only">
                    {q}
                  </Label>
                  <Input
                    id={fieldId(i)}
                    className="min-w-0 flex-1"
                    placeholder={q}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") {
                        e.preventDefault();
                        close(i);
                      }
                      if (e.key !== "Enter") return;
                      e.preventDefault();
                      fill(i);
                    }}
                  />
                  <Button
                    type="button"
                    size="sm"
                    aria-label={fmt(t.fillLabel, { q })}
                    onClick={() => fill(i)}
                  >
                    {t.fill}
                  </Button>
                </span>
              ) : (
                <button
                  id={spotId(i)}
                  type="button"
                  className="rounded bg-amber-100 px-1 py-0.5 text-amber-900 underline decoration-amber-500 decoration-dotted underline-offset-2 hover:bg-amber-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700"
                  onClick={() => openSpot(i)}
                >
                  {fmt(t.spot, { q })}
                </button>
              )}
              {ctx?.after}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
