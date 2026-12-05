/** The sections of Start (P27.3): the question box, *Deze week* and the courses (Helder). */

import { useId } from "react";
import { Form, Link } from "react-router";
import { ArrowRight, Check, GraduationCap, Search, TriangleAlert } from "lucide-react";
import { courseTabHref } from "~/lib/courses/tabs";
import type { CourseSize } from "~/lib/courses/types";
import { fmt } from "~/lib/i18n/format";
import { loc, type LocalizedText } from "~/lib/i18n/localized";
import { useLocale, type useT } from "~/lib/i18n/useT";
import { cn } from "~/lib/utils";
import { ToolIcon } from "~/components/ToolIcon";
import { Button, Select } from "~/components/ui";

/** Longest question the box accepts (the loader cuts at the same length). */
export const MAX_QUERY = 200;

type T = ReturnType<typeof useT>;

/** *Deze week* before any course has a start date: open findings and the latest work. */
interface StartWeek {
  findings: { courseId: string; courseName: string; text: string }[];
  recent: { id: string; toolName: LocalizedText; createdAt: Date | string }[];
}

const link =
  "inline-flex items-center gap-1 text-sm font-semibold text-violet-600 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600";
const sectionTitle = "font-display text-[1.4rem] leading-tight font-semibold tracking-tight";
const eyebrow = "text-xs font-semibold uppercase tracking-[0.08em] text-slate-500";
/** A row in a list on Start: what is at its end (arrow, date, label) stays on its line. */
const row =
  "group flex items-center gap-3.5 rounded-lg px-1 py-3.5 text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600";
const rowTitle = "block font-semibold group-hover:underline group-hover:underline-offset-[3px]";
/** A card section on Start, the same look as `Card` but its own landmark. */
const card =
  "flex flex-col gap-[18px] rounded-[22px] border border-slate-200 bg-white p-[clamp(20px,3vw,32px)] shadow-sm";
const tile = "grid size-[42px] shrink-0 place-items-center rounded-[13px]";

export function QuestionBox({
  t,
  query,
  course,
  courses,
  results,
}: {
  t: T;
  query: string;
  course: string | null;
  courses: { id: string; name: string }[];
  results: { slug: string; name: LocalizedText; tagline: LocalizedText; icon?: string }[];
}) {
  const s = t.start;
  const locale = useLocale();
  const id = useId();
  const hintId = `${id}-hint`;
  const href = (slug: string) => `/tools/${slug}${course ? `?course=${course}` : ""}`;

  return (
    <section className="flex flex-col gap-4">
      <Form method="get" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1.5">
          <h2 className={sectionTitle}>
            <label htmlFor={`${id}-q`}>{s.ask}</label>
          </h2>
          <p id={hintId} className="text-[13px] text-slate-500">
            {s.askHint}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 rounded-[22px] border border-slate-400 bg-white p-2.5 shadow-sm">
          <div className="flex min-w-0 flex-[999_1_280px] items-center gap-2.5 rounded-full pl-3.5 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-violet-600">
            <Search className="size-[18px] shrink-0 text-slate-500" aria-hidden />
            <input
              id={`${id}-q`}
              name="q"
              type="search"
              defaultValue={query}
              maxLength={MAX_QUERY}
              placeholder={s.searchPlaceholder}
              aria-describedby={hintId}
              className="h-11 min-w-0 flex-1 border-0 bg-transparent text-[15px] text-slate-900 outline-none placeholder:text-slate-500"
            />
          </div>
          {courses.length > 0 && (
            <div className="flex flex-[1_1_220px] flex-wrap items-center gap-x-2.5 gap-y-1">
              <label htmlFor={`${id}-course`} className="text-sm font-medium text-slate-700">
                {s.course}
              </label>
              <Select
                id={`${id}-course`}
                name="course"
                defaultValue={course ?? ""}
                className="w-auto min-w-40 flex-1 rounded-full"
              >
                <option value="">{s.courseNone}</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
          )}
          <Button type="submit" variant="secondary">
            {s.submit}
          </Button>
        </div>
      </Form>

      {query && (
        <div className="mt-2">
          {results.length > 0 ? (
            <>
              <h2 className={cn(eyebrow, "mb-3")}>{s.results}</h2>
              <ul className="grid list-none gap-3 p-0 sm:grid-cols-3">
                {results.map((r) => (
                  <li key={r.slug}>
                    <Link
                      to={href(r.slug)}
                      className="flex h-full flex-col gap-2 rounded-[22px] border border-slate-200 bg-white p-4 shadow-sm transition-colors hover:border-slate-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
                    >
                      <span className="flex items-center gap-2 font-semibold text-slate-900">
                        <ToolIcon name={r.icon} className="size-5 shrink-0 text-violet-600" />
                        {loc(r.name, locale)}
                      </span>
                      <span className="text-sm text-slate-600">{loc(r.tagline, locale)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-sm text-slate-600">{s.noResults}</p>
          )}
        </div>
      )}

      <p className="flex flex-wrap gap-x-5 gap-y-1 pl-1.5">
        <Link to="/tools" className={link}>
          {s.allTools}
          <ArrowRight className="size-4" aria-hidden />
        </Link>
        <Link to="/projects" className={link}>
          {t.nav.projects}
        </Link>
      </p>
    </section>
  );
}

export function Week({
  t,
  week,
  hint,
}: {
  t: T;
  week: StartWeek;
  hint?: { courseId: string } | null;
}) {
  const s = t.start;
  const locale = useLocale();
  const empty = week.findings.length === 0 && week.recent.length === 0;
  return (
    <section aria-labelledby="start-week" className={card}>
      <h2 id="start-week" className={sectionTitle}>
        {s.week}
      </h2>
      {hint && (
        <p className="text-sm text-slate-600">
          {t.week.startDateHint}{" "}
          <Link
            to={`/courses/${hint.courseId}`}
            className="font-semibold text-violet-600 underline underline-offset-2"
          >
            {t.week.startDateLink}
          </Link>
        </p>
      )}
      {empty && <p className="text-sm text-slate-600">{s.weekEmpty}</p>}
      {week.findings.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <h3 className={eyebrow}>{s.weekFindings}</h3>
          <ul className="list-none divide-y divide-slate-200 p-0">
            {week.findings.map((f) => (
              <li key={`${f.courseId}-${f.text}`}>
                <Link to={courseTabHref(f.courseId, "check")} className={row}>
                  <span aria-hidden className={cn(tile, "bg-amber-50 text-amber-800")}>
                    <TriangleAlert className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={rowTitle}>{f.text}</span>
                    <span className="block text-[13px] text-slate-500">{f.courseName}</span>
                  </span>
                  <ArrowRight className="size-4 shrink-0 text-slate-500" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      {week.recent.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h3 className={eyebrow}>{s.recent}</h3>
            <Link to="/projects" className={cn(link, "text-[13.5px]")}>
              {fmt(s.recentAll, { place: t.nav.projects })}
            </Link>
          </div>
          <ul className="list-none divide-y divide-slate-200 p-0">
            {week.recent.map((g) => (
              <li key={g.id}>
                <Link to="/projects" className={row}>
                  <span className={cn(rowTitle, "min-w-0 flex-1")}>{loc(g.toolName, locale)}</span>
                  <time
                    dateTime={new Date(g.createdAt).toISOString()}
                    className="shrink-0 text-[13px] text-slate-500 tabular-nums"
                  >
                    {new Date(g.createdAt).toLocaleDateString(locale, {
                      day: "numeric",
                      month: "short",
                    })}
                  </time>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

export function Courses({
  t,
  courses,
}: {
  t: T;
  courses: { id: string; name: string; size: CourseSize; findings: number }[];
}) {
  const s = t.start;
  const count = (n: number) =>
    n === 0 ? s.findingsNone : n === 1 ? s.findingsCountOne : fmt(s.findingsCount, { count: n });
  return (
    <section aria-labelledby="start-courses" className={card}>
      <div className="flex flex-wrap items-baseline justify-between gap-2.5">
        <h2 id="start-courses" className={sectionTitle}>
          {s.courses}
        </h2>
        <Link to="/courses" className={link}>
          {s.coursesAll}
        </Link>
      </div>
      <ul className="list-none divide-y divide-slate-200 p-0">
        {courses.map((c) => (
          <li key={c.id}>
            <Link to={`/courses/${c.id}`} className={row}>
              <span aria-hidden className={cn(tile, "bg-slate-100")}>
                <GraduationCap className="size-5" />
              </span>
              <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <span className="flex min-w-0 flex-col">
                  <span className={rowTitle}>{c.name}</span>
                  <span className="text-[13px] text-slate-600">{t.designs.sizes[c.size]}</span>
                </span>
                <span
                  className={cn(
                    "inline-flex min-h-[26px] items-center gap-1.5 rounded-full px-2.5 text-[12.5px] font-medium whitespace-nowrap",
                    c.findings > 0 ? "bg-amber-50 text-amber-800" : "bg-violet-50 text-violet-600",
                  )}
                >
                  {c.findings > 0 ? (
                    <span aria-hidden className="size-2 rounded-full bg-current" />
                  ) : (
                    <Check className="size-3.5" aria-hidden />
                  )}
                  {count(c.findings)}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
