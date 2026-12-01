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
import type { WorkItem, WorkTargets } from "./types";
import { longWhen } from "./when";
import { WorkVersions } from "./WorkVersions";

interface Props extends WorkTargets {
  id: string;
  headingRef: Ref<HTMLHeadingElement>;
  item: WorkItem;
  title: string;
  tool: string;
  timeZone: string;
}

/** The chosen piece of work: the result itself, and everything you can do with it. */
export function WorkPreview({
  id,
  headingRef,
  item,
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
  const versions = (item.earlier?.length ?? 0) + 1;
  const language = m.languages[item.outputLanguage as keyof typeof m.languages];
  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className="flex min-w-0 flex-col gap-4 rounded-[22px] border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
    >
      <div className="flex flex-col gap-2">
        <p className="text-xs font-semibold tracking-[0.08em] text-slate-500 uppercase">{tool}</p>
        <h2
          id={headingId}
          ref={headingRef}
          tabIndex={-1}
          className="font-display text-[1.4rem] leading-tight font-semibold tracking-tight break-words text-slate-900 focus:outline-none"
        >
          {title}
        </h2>
        <div className="flex flex-wrap gap-1.5">
          <Badge>{longWhen(item.createdAt, locale, timeZone)}</Badge>
          {versions > 1 && (
            <Badge className="bg-lime text-lime-ink">{fmt(m.versionLatest, { n: versions })}</Badge>
          )}
          {item.stageId && <Badge>{item.stageId}</Badge>}
          <CourseLinkBadges links={item.courseLinks ?? []} />
        </div>
      </div>

      {item.resumable && (
        <Link
          to={`/tools/${item.toolSlug}?resume=${item.id}`}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-slate-900 px-5 text-[15px] font-semibold text-white hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2"
        >
          {m.resume}
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      )}

      <ResultPanel markdown={item.outputMarkdown} title={tool} />
      <WorkVersions item={item} timeZone={timeZone} />

      <div className="flex flex-col gap-3">
        <ExportMenu generationId={item.id} />
        <CourseLinkForm generationId={item.id} targets={courses} links={item.courseLinks ?? []} />
        {dossiers.length > 0 && (
          <Form method="post" className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="intent" value="addToDossier" />
            <input type="hidden" name="id" value={item.id} />
            <div className="w-full min-w-0 sm:w-auto">
              <Label htmlFor={`dossier-${item.id}`}>{t.portfolio.addToDossierLabel}</Label>
              <Select id={`dossier-${item.id}`} name="dossierId">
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
        <FeedbackWidget generationId={item.id} />
      </div>

      <p className="text-[13px] text-slate-500">
        {fmt(m.madeWith, { model: item.model, language: language ?? item.outputLanguage })}
      </p>
      <div>
        <ConfirmDialog
          triggerLabel={m.delete}
          triggerIcon={<Trash2 className="size-4" aria-hidden />}
          triggerVariant="ghost"
          triggerClassName="-ml-3 text-red-600 hover:bg-red-50 hover:text-red-700"
          title={m.deleteTitle}
          // With versions, the whole piece of work goes: every version of it.
          description={versions > 1 ? fmt(m.deleteEntryBody, { n: versions }) : m.deleteBody}
          confirmLabel={m.delete}
          cancelLabel={t.confirm.cancel}
          fields={
            versions > 1 && item.entryId
              ? { intent: "deleteEntry", id: item.entryId }
              : { intent: "delete", id: item.id }
          }
        />
      </div>
    </section>
  );
}
