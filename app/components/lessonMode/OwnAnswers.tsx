/**
 * Live voting (BESLUIT-2026-12-08-1): a statement's own answers, when the colours do not fit.
 * Closed by default: the colours stay the standard. One answer per line, or "Ja / Nee" in a tap.
 */
import { useId } from "react";
import { Button, HelpText, Label, Textarea } from "~/components/ui";
import { CHOICE_MAX, CHOICES_MAX } from "~/lib/vote/choices";
import { useT } from "~/lib/i18n/useT";

export function OwnAnswers({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const m = useT().vote.teacher;
  const id = useId();
  return (
    <details className="[&[open]>summary]:mb-2" open={value !== "" || undefined}>
      <summary className="cursor-pointer rounded-md text-sm font-medium text-violet-700 focus-visible:outline-2 focus-visible:outline-violet-600">
        {m.own}
      </summary>
      <div className="grid gap-1.5">
        <Label htmlFor={`${id}-own`}>{m.ownField}</Label>
        <Textarea
          id={`${id}-own`}
          rows={3}
          value={value}
          maxLength={CHOICES_MAX * (CHOICE_MAX + 1)}
          onChange={(e) => onChange(e.target.value)}
          aria-describedby={`${id}-own-hint`}
        />
        <HelpText id={`${id}-own-hint`}>{m.ownHint}</HelpText>
        <div>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => onChange(m.yesNo.replace(" / ", "\n"))}
          >
            {m.yesNo}
          </Button>
        </div>
      </div>
    </details>
  );
}
