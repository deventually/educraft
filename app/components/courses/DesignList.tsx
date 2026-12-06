import { useEffect, useId, useRef } from "react";
import { Form, Link, useActionData, useSearchParams } from "react-router";
import { Archive, ArchiveRestore, Copy, Trash2 } from "lucide-react";
import type { ProgressStep } from "~/lib/courses/progress";
import { COURSE_SIZES, type CourseSize } from "~/lib/courses/types";
import { Button, Card } from "~/components/ui";
import { ConfirmDialog } from "~/components/ConfirmDialog";
import { useT } from "~/lib/i18n/useT";
import { fmt } from "~/lib/i18n/format";
import { cn } from "~/lib/utils";

interface DesignRow {
  id: string;
  name: string;
  size: CourseSize;
  /** The owner's name when it is a colleague's design; null = the viewer's own. */
  ownerName: string | null;
  role?: "owner" | "editor" | "co-owner";
  /** Duplicate and archive: the owner or a co-owner. */
  manage: boolean;
  outcomes: number;
  findings: number;
  progress?: { complete: number; total: number; next: ProgressStep["id"] | null };
}

interface ArchivedRow {
  id: string;
  name: string;
  size: CourseSize;
  /** Only the owner deletes. */
  owner: boolean;
  manage: boolean;
}

const link = "font-medium text-slate-900 underline-offset-2 hover:underline";

/** A row action that posts at once: duplicate, archive or restore. Named after its design. */
function RowAction({
  intent,
  id,
  name,
  label,
  icon,
}: {
  intent: "duplicate" | "archive" | "restore";
  id: string;
  name: string;
  label: string;
  icon: React.ReactNode;
}) {
  return (
    <Form method="post">
      <input type="hidden" name="intent" value={intent} />
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="ghost" size="sm" aria-label={`${label}: ${name}`}>
        {icon}
        {label}
      </Button>
    </Form>
  );
}

function DeleteAction({ id, name }: { id: string; name: string }) {
  const t = useT();
  const c = t.courses;
  return (
    <ConfirmDialog
      triggerLabel={c.delete}
      triggerContext={name}
      triggerIcon={<Trash2 className="size-4" aria-hidden />}
      triggerVariant="ghost"
      triggerClassName="text-red-700 hover:bg-red-50 hover:text-red-800"
      title={c.deleteTitle}
      description={c.deleteBody}
      confirmLabel={c.delete}
      cancelLabel={t.confirm.cancel}
      fields={{ intent: "delete", id }}
    />
  );
}

/** The filter on size: links, so a filtered list has its own address and the back button works. */
function SizeFilter({ courses, current }: { courses: DesignRow[]; current: CourseSize | null }) {
  const d = useT().designs;
  const id = useId();
  const count = (size: CourseSize) => courses.filter((c) => c.size === size).length;
  const options = [
    { size: null, label: fmt(d.filter.all, { count: courses.length }), to: "/courses" },
    ...COURSE_SIZES.map((size) => ({
      size,
      label: fmt(d.filter.sizes[size], { count: count(size) }),
      to: `/courses?size=${size}`,
    })),
  ];
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <span id={id} className="text-sm text-slate-600">
        {d.filter.label}
      </span>
      <ul aria-labelledby={id} className="flex list-none flex-wrap gap-2 p-0">
        {options.map((o) => {
          const active = o.size === current;
          return (
            <li key={o.to}>
              <Link
                to={o.to}
                aria-current={active ? "true" : undefined}
                preventScrollReset
                className={cn(
                  "inline-flex min-h-9 items-center rounded-full border px-3.5 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2",
                  active
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-300 bg-white text-slate-800 hover:border-slate-900",
                )}
              >
                {o.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** The size and how far the design is, as text under its name. */
function RowFacts({ design }: { design: DesignRow }) {
  const t = useT();
  const c = t.courses;
  const progress = design.progress;
  return (
    <>
      <p className="text-sm text-slate-600">
        {`${t.designs.sizes[design.size]} · ${fmt(c.summary, {
          outcomes: design.outcomes,
          findings: design.findings,
        })}`}
      </p>
      {progress && (
        <p className="text-sm text-slate-600">
          {[
            fmt(c.progress.summary, { done: progress.complete, total: progress.total }),
            progress.next &&
              fmt(c.progress.next, {
                step: c.progress.steps[progress.next].title,
              }),
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}
      {design.ownerName && (
        <p className="text-sm text-slate-600">
          {fmt(t.courseMembers.ownerBadge, {
            owner: design.ownerName,
            role: t.courseMembers.roles[design.role === "co-owner" ? "co-owner" : "editor"],
          })}
        </p>
      )}
    </>
  );
}

/** Actions after which the row is gone from where it was: archive, restore and delete. */
const MOVES = new Set(["archive", "restore", "delete"]);

/**
 * After a row leaves its list, focus would fall back to the page (WCAG 2.4.3): it goes to the
 * heading of the list instead, or to the archive's heading when the list is empty.
 */
function useFocusAfterMove(hasList: boolean) {
  const answer = useActionData() as { ok?: boolean; intent?: string } | undefined;
  const list = useRef<HTMLHeadingElement>(null);
  const archive = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!answer?.ok || !MOVES.has(answer.intent ?? "")) return;
    (hasList ? list : archive).current?.focus();
  }, [answer, hasList]);
  return { list, archive };
}

const sizeParam = (value: string | null): CourseSize | null =>
  (COURSE_SIZES as readonly string[]).includes(value ?? "") ? (value as CourseSize) : null;

/**
 * The list of designs (design routes, part 4): every course, workshop, single lesson and single
 * test with its size, a filter on size, and per row duplicate, archive and (the owner) delete.
 * Archived designs stand apart below, to open, restore or delete.
 */
export function DesignList({
  courses,
  archived,
}: {
  courses: DesignRow[];
  archived: ArchivedRow[];
}) {
  const t = useT();
  const c = t.courses;
  const d = t.designs;
  const id = useId();
  const [params] = useSearchParams();
  const current = sizeParam(params.get("size"));
  const shown = current ? courses.filter((x) => x.size === current) : courses;
  const headings = useFocusAfterMove(courses.length > 0);

  return (
    <>
      {courses.length > 0 && (
        <section className="mt-8" aria-labelledby={`${id}-list`}>
          <h2
            id={`${id}-list`}
            ref={headings.list}
            tabIndex={-1}
            className="text-lg font-medium text-slate-900"
          >
            {c.listTitle}
          </h2>
          <SizeFilter courses={courses} current={current} />
          {shown.length === 0 ? (
            <p className="mt-4 text-sm text-slate-600">
              {fmt(d.filter.none, { size: current ? d.filter.sizesPlain[current] : "" })}
            </p>
          ) : (
            <ul aria-labelledby={`${id}-list`} className="mt-4 space-y-3">
              {shown.map((design) => (
                <li key={design.id}>
                  <Card className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-4 py-3">
                    <div className="min-w-0">
                      <Link to={`/courses/${design.id}`} className={link}>
                        {design.name}
                      </Link>
                      <RowFacts design={design} />
                    </div>
                    {design.manage && (
                      <div className="flex flex-wrap gap-1">
                        <RowAction
                          intent="duplicate"
                          id={design.id}
                          name={design.name}
                          label={d.duplicate}
                          icon={<Copy className="size-4" aria-hidden />}
                        />
                        <RowAction
                          intent="archive"
                          id={design.id}
                          name={design.name}
                          label={d.archive}
                          icon={<Archive className="size-4" aria-hidden />}
                        />
                        {!design.ownerName && <DeleteAction id={design.id} name={design.name} />}
                      </div>
                    )}
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {archived.length > 0 && (
        <section className="mt-10" aria-labelledby={`${id}-archive`}>
          <h2
            id={`${id}-archive`}
            ref={headings.archive}
            tabIndex={-1}
            className="text-lg font-medium text-slate-900"
          >
            {fmt(d.archived.title, { count: archived.length })}
          </h2>
          <p className="mt-1 max-w-[65ch] text-sm text-slate-600">{d.archived.intro}</p>
          <ul className="mt-3 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white/60">
            {archived.map((design) => (
              <li
                key={design.id}
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2"
              >
                <div className="min-w-0">
                  <Link to={`/courses/${design.id}`} className={link}>
                    {design.name}
                  </Link>
                  <p className="text-sm text-slate-600">{d.sizes[design.size]}</p>
                </div>
                <div className="flex flex-wrap gap-1">
                  {design.manage && (
                    <RowAction
                      intent="restore"
                      id={design.id}
                      name={design.name}
                      label={d.restore}
                      icon={<ArchiveRestore className="size-4" aria-hidden />}
                    />
                  )}
                  {design.owner && <DeleteAction id={design.id} name={design.name} />}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
