import type { Ref } from "react";
import { Form, Link } from "react-router";
import { ArrowRight, Trash2 } from "lucide-react";
import { ConfirmDialog } from "~/components/ConfirmDialog";
import { CourseLinkBadges, CourseLinkForm } from "~/components/courses/CourseLinks";
import { ExportMenu } from "~/components/export/ExportMenu";
import { FeedbackWidget } from "~/components/FeedbackWidget";
import { ResultPanel } from "~/components/ResultPanel";
import { Badge, Button, Label, Select } from "~/components/ui";
import { fmt } from "~/lib/i18n/format";
import { useLocale, useT } from "~/lib/i18n/useT";
import type { WorkItem, WorkTargets, WorkVersion } from "./types";
import { longWhen } from "./when";
import { WorkTitle } from "./WorkTitle";

interface Props extends WorkTargets {
  id: string;
  headingRef: Ref<HTMLHeadingElement>;
  item: WorkItem;
  /** The version shown: number `n` of `total`, the newest is `total`. */
  version: WorkVersion;
  n: number;
  total: number;
  title: string;
  tool: string;
  timeZone: string;
}

/** The chosen piece of work: the result itself, and everything you can do with it. */
export function WorkPreview({
  id,
  headingRef,
  item,
  version: v,
  n,
  total,
  title,
  tool,
  timeZone,
  courses,
  dossiers,
}: Props) {
  const t = useT();
  const m = t.projects;
  const locale = useLocale();
  const headingId = `${id}-title`;
  const language = m.languages[v.outputLanguage as keyof typeof m.languages];
  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className="flex min-w-0 flex-col gap-4 rounded-[22px] border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
    >
      <div className="flex flex-col gap-2">
        <p className="text-xs font-semibold tracking-[0.08em] text-slate-500 uppercase">{tool}</p>
        <WorkTitle id={headingId} headingRef={headingRef} title={title} entryId={item.entryId} />
        <div className="flex flex-wrap gap-1.5">
          <Badge>{longWhen(v.createdAt, locale, timeZone)}</Badge>
          {total > 1 && (
            <Badge className="bg-lime text-lime-ink">{fmt(m.versionOf, { n, total })}</Badge>
          )}
          {v.stageId && <Badge>{v.stageId}</Badge>}
          <CourseLinkBadges links={v.courseLinks ?? []} />
        </div>
      </div>

      {item.resumable && (
        <Link
          to={`/tools/${item.toolSlug}?resume=${v.id}`}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-slate-900 px-5 text-[15px] font-semibold text-white hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2"
        >
          {n === total ? m.resume : fmt(m.resumeVersion, { n })}
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      )}

      <ResultPanel markdown={v.outputMarkdown} title={tool} />

      <div className="flex flex-col gap-3">
        <ExportMenu generationId={v.id} />
        <CourseLinkForm generationId={v.id} targets={courses} links={v.courseLinks ?? []} />
        {dossiers.length > 0 && (
          <Form method="post" className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="intent" value="addToDossier" />
            <input type="hidden" name="id" value={v.id} />
            <div className="w-full min-w-0 sm:w-auto">
              <Label htmlFor={`dossier-${v.id}`}>{t.portfolio.addToDossierLabel}</Label>
              <Select id={`dossier-${v.id}`} name="dossierId">
                {dossiers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </Select>
            </div>
            <Button type="submit" variant="secondary" size="sm">
              {t.portfolio.addToDossier}
            </Button>
          </Form>
        )}
        {/* Every saved result, a chat too, is ratable here by its known id. */}
        <FeedbackWidget generationId={v.id} />
      </div>

      <p className="text-[13px] text-slate-500">
        {fmt(m.madeWith, { model: v.model, language: language ?? v.outputLanguage })}
      </p>
      <div className="flex flex-wrap gap-x-2">
        {/* One version (the newest too): the others stay. Without versions: the work. */}
        <ConfirmDialog
          triggerLabel={total > 1 ? m.deleteThisVersion : m.delete}
          triggerIcon={<Trash2 className="size-4" aria-hidden />}
          triggerVariant="ghost"
          triggerClassName="-ml-3 text-red-600 hover:bg-red-50 hover:text-red-700"
          title={total > 1 ? m.deleteVersionTitle : m.deleteTitle}
          description={total > 1 ? m.deleteVersionBody : m.deleteBody}
          confirmLabel={m.delete}
          cancelLabel={t.confirm.cancel}
          fields={{ intent: "delete", id: v.id, entry: item.entryId ?? item.id }}
        />
        {total > 1 && (
          <ConfirmDialog
            triggerLabel={m.deleteAll}
            triggerIcon={<Trash2 className="size-4" aria-hidden />}
            triggerVariant="ghost"
            triggerClassName="text-red-600 hover:bg-red-50 hover:text-red-700"
            title={m.deleteTitle}
            description={fmt(m.deleteEntryBody, { n: total })}
            confirmLabel={m.delete}
            cancelLabel={t.confirm.cancel}
            fields={{ intent: "deleteEntry", id: item.entryId ?? item.id }}
          />
        )}
      </div>
    </section>
  );
}
