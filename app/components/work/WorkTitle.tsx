import { type Ref, useEffect, useId, useRef, useState } from "react";
import { Form } from "react-router";
import { Pencil } from "lucide-react";
import { Button, Input, Label } from "~/components/ui";
import { useT } from "~/lib/i18n/useT";

interface Props {
  id: string;
  headingRef: Ref<HTMLHeadingElement>;
  title: string;
  /** The piece of work (all its versions) the title is for. */
  entryId?: string;
}

/**
 * The title of a piece of work, with "Wijzig titel": a small form in place that keeps the
 * title for every version. Focus goes into the field, and back to the button after.
 */
export function WorkTitle({ id, headingRef, title, entryId }: Props) {
  const m = useT().projects;
  const [editing, setEditing] = useState(false);
  const [refocus, setRefocus] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const fieldId = useId();
  const hintId = useId();
  const buttonId = useId();

  useEffect(() => {
    if (editing) field.current?.focus();
    else if (refocus) {
      document.getElementById(buttonId)?.focus();
      setRefocus(false);
    }
  }, [editing, refocus, buttonId]);

  const close = () => {
    setEditing(false);
    setRefocus(true);
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start gap-2">
        <h2
          id={id}
          ref={headingRef}
          tabIndex={-1}
          className="min-w-0 flex-1 font-display text-[1.4rem] leading-tight font-semibold tracking-tight break-words text-slate-900 focus:outline-none"
        >
          {title}
        </h2>
        {entryId && !editing && (
          <Button
            id={buttonId}
            type="button"
            variant="ghost"
            size="sm"
            className="shrink-0"
            aria-label={m.rename}
            onClick={() => setEditing(true)}
          >
            <Pencil className="size-4" aria-hidden />
          </Button>
        )}
      </div>
      {entryId && editing && (
        <Form
          method="post"
          className="flex flex-col gap-2"
          onSubmit={close}
          onKeyDown={(e) => {
            if (e.key === "Escape") close();
          }}
        >
          <input type="hidden" name="intent" value="rename" />
          <input type="hidden" name="id" value={entryId} />
          <Label htmlFor={fieldId}>{m.titleLabel}</Label>
          <Input
            ref={field}
            id={fieldId}
            name="title"
            defaultValue={title}
            maxLength={120}
            aria-describedby={hintId}
          />
          <p id={hintId} className="text-[13px] text-slate-500">
            {m.titleHint}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm">
              {m.saveTitle}
            </Button>
            <Button type="button" variant="secondary" size="sm" onClick={close}>
              {m.cancel}
            </Button>
          </div>
        </Form>
      )}
    </div>
  );
}
