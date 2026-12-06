import { useId } from "react";
import { Form } from "react-router";
import { ArchiveRestore } from "lucide-react";
import { Button } from "~/components/ui";
import { useT } from "~/lib/i18n/useT";

/**
 * On an archived design's own page (design routes, part 4): it is in the archive, and the owner
 * or a co-owner puts it back with one button. An editor reads the notice without the button.
 */
export function ArchivedNotice({ canRestore }: { canRestore: boolean }) {
  const d = useT().designs;
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-300 bg-slate-100 px-4 py-3"
    >
      <div className="min-w-0">
        <h2 id={id} className="text-base font-medium text-slate-900">
          {d.archivedNotice.title}
        </h2>
        <p className="mt-1 max-w-[65ch] text-sm text-slate-700">{d.archivedNotice.body}</p>
      </div>
      {canRestore && (
        <Form method="post">
          <input type="hidden" name="intent" value="restore" />
          <Button type="submit" variant="secondary" size="sm">
            <ArchiveRestore className="size-4" aria-hidden />
            {d.restore}
          </Button>
        </Form>
      )}
    </section>
  );
}
