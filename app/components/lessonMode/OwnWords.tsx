/**
 * A statement's own words with the colours ("Klopt", "Weet ik niet", "Klopt niet"). Closed by
 * default; the colours stay, and a colour left empty keeps its standard words.
 */
import { useId } from "react";
import { HelpText, Input, Label } from "~/components/ui";
import { type ColourWords, READINGS } from "~/lib/lessonMode/live";
import { CHOICE_MAX } from "~/lib/vote/choices";
import { useT } from "~/lib/i18n/useT";

export function OwnWords({
  value,
  onChange,
}: {
  value: ColourWords;
  onChange: (v: ColourWords) => void;
}) {
  const t = useT();
  const m = t.vote.teacher;
  const id = useId();
  return (
    <details
      className="[&[open]>summary]:mb-2"
      open={Object.values(value).some(Boolean) || undefined}
    >
      <summary className="cursor-pointer rounded-md text-sm font-medium text-violet-700 focus-visible:outline-2 focus-visible:outline-violet-600">
        {m.words}
      </summary>
      <div className="grid gap-2">
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(180px,100%),1fr))] gap-2">
          {READINGS.map((r) => (
            <div key={r} className="grid gap-1.5">
              <Label htmlFor={`${id}-${r}`}>{m.wordsField[r]}</Label>
              <Input
                id={`${id}-${r}`}
                value={value[r] ?? ""}
                maxLength={CHOICE_MAX}
                placeholder={t.vote.choices[r]}
                onChange={(e) => onChange({ ...value, [r]: e.target.value })}
                aria-describedby={`${id}-hint`}
              />
            </div>
          ))}
        </div>
        <HelpText id={`${id}-hint`}>{m.wordsHint}</HelpText>
      </div>
    </details>
  );
}

/** The words typed, trimmed; empty ones left out, and `null` when none is left. */
export function wordsOf(value: ColourWords): ColourWords | null {
  const words = Object.fromEntries(
    READINGS.flatMap((r) => {
      const w = value[r]?.trim();
      return w ? [[r, w]] : [];
    }),
  ) as ColourWords;
  return Object.keys(words).length ? words : null;
}
