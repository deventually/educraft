import { Link } from "react-router";
import { ChevronRight, Trash2 } from "lucide-react";
import { ConfirmDialog } from "~/components/ConfirmDialog";
import { fmt } from "~/lib/i18n/format";
import { useLocale, useT } from "~/lib/i18n/useT";
import type { WorkItem } from "./types";
import { longWhen } from "./when";

interface Props {
  item: WorkItem;
  timeZone: string;
}

/**
 * The earlier versions of a piece of work, folded under it (a native disclosure). Each one can
 * be taken up again in its tool, or deleted on its own.
 */
export function WorkVersions({ item, timeZone }: Props) {
  const t = useT();
  const m = t.projects;
  const locale = useLocale();
  const earlier = item.earlier ?? [];
  if (earlier.length === 0) return null;
  return (
    <details className="group rounded-[14px] border border-slate-200">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-[14px] px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 [&::-webkit-details-marker]:hidden">
        <ChevronRight
          className="size-4 shrink-0 transition-transform group-open:rotate-90 motion-reduce:transition-none"
          aria-hidden
        />
        {fmt(m.versionsEarlier, { n: earlier.length })}
      </summary>
      <ol className="border-t border-slate-200">
        {earlier.map((v, i) => {
          const n = earlier.length - i;
          const labelId = `version-${v.id}`;
          return (
            <li
              key={v.id}
              aria-labelledby={labelId}
              className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-slate-200 px-4 py-3 first:border-t-0"
            >
              <span id={labelId} className="min-w-0 flex-1 text-sm text-slate-700">
                <span className="font-semibold text-slate-900">{fmt(m.version, { n })}</span>
                {" · "}
                {longWhen(v.createdAt, locale, timeZone)}
              </span>
              {item.resumable && (
                <Link
                  to={`/tools/${item.toolSlug}?resume=${v.id}`}
                  className="inline-flex h-9 items-center rounded-full border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-900 hover:border-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2"
                >
                  {fmt(m.resumeVersion, { n })}
                </Link>
              )}
              <ConfirmDialog
                triggerLabel={fmt(m.deleteVersion, { n })}
                triggerIcon={<Trash2 className="size-4" aria-hidden />}
                triggerIconOnly
                triggerVariant="ghost"
                triggerClassName="text-red-600 hover:bg-red-50 hover:text-red-700"
                title={m.deleteVersionTitle}
                description={m.deleteVersionBody}
                confirmLabel={m.delete}
                cancelLabel={t.confirm.cancel}
                fields={{ intent: "delete", id: v.id }}
              />
            </li>
          );
        })}
      </ol>
    </details>
  );
}
