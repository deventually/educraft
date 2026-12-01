import { useId, useState, type ReactNode } from "react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Button } from "~/components/ui";
import { cn } from "~/lib/utils";
import { useT } from "~/lib/i18n/useT";
import { useHelpBeside } from "~/components/tool/ToolHelp";

interface Props {
  /** The form: inputs, settings, its own buttons and errors. */
  form: ReactNode;
  /** True once there is a result worth the room; only then can the form fold away. */
  canFold: boolean;
  /** Width of the form column on a wide screen. */
  formWidth?: "narrow" | "wide";
  /** The results; a function gets whether the form is folded, to lay itself out wider. */
  children: ReactNode | ((folded: boolean) => ReactNode);
}

const FORM_COLUMN = {
  narrow: "lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]",
  wide: "lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]",
} as const;

/**
 * The tool page's form beside its results, with a "fold the form away" toggle
 * once there is a result. Folded, the toggle gets its own row and the results
 * take the full width (on a phone: they move up, right under the toggle). The
 * form is hidden, never unmounted, so its values and uploads stay.
 *
 * While the tool's help is open, its panel stands at the top of the results column, beside
 * the form (on a phone: above it).
 */
export function FormResultLayout({ form, canFold, formWidth = "wide", children }: Props) {
  const t = useT();
  const formId = useId();
  const [open, setOpen] = useState(true);
  const folded = canFold && !open;
  const help = useHelpBeside();
  const beside = Boolean(help) && !folded;

  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-6",
        !folded && FORM_COLUMN[formWidth],
        // The panel spans the column beside the form, so it can stay in sight while the page
        // scrolls to a lit field; the results follow under it.
        beside && "lg:[&>*:last-child]:col-start-2 lg:[&>*:last-child]:row-start-2",
      )}
    >
      {help ? (
        <div
          className={cn(
            "min-w-0",
            beside &&
              "lg:sticky lg:top-3 lg:z-10 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:max-h-[calc(100dvh-5.5rem-1px)] lg:self-start lg:overflow-y-auto",
          )}
        >
          {help}
        </div>
      ) : null}
      {/* A flex gap, not space-y: margins would still space the hidden form. */}
      <div
        className={cn(
          "flex min-w-0 flex-col items-start gap-4",
          beside && "lg:col-start-1 lg:row-span-2 lg:row-start-1",
        )}
      >
        {canFold && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-expanded={!folded}
            aria-controls={formId}
            onClick={() => setOpen((o) => !o)}
          >
            {folded ? (
              <PanelLeftOpen className="size-4" aria-hidden />
            ) : (
              <PanelLeftClose className="size-4" aria-hidden />
            )}
            {folded ? t.tool.formShow : t.tool.formHide}
          </Button>
        )}
        <div id={formId} hidden={folded} className="w-full space-y-4">
          {form}
        </div>
      </div>
      {typeof children === "function" ? children(folded) : children}
    </div>
  );
}
