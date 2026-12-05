import { useId } from "react";
import { Link, redirect, useActionData } from "react-router";
import { GraduationCap } from "lucide-react";
import type { Route } from "./+types/courses._index";
import { requireCourseUser } from "~/server/courses.server";
import { createCourse, deleteCourse, listCourses } from "~/server/repositories/courses.server";
import { designListAction } from "~/server/designList.server";
import { listProfiles } from "~/server/repositories/profiles.server";
import { copySharedItem } from "~/server/repositories/shares.server";
import { sharedWithMe } from "~/server/sharing.server";
import { SharedWithMe } from "~/components/sharing/SharedWithMe";
import { checkAlignment } from "~/lib/courses/alignment";
import { courseProgress } from "~/lib/courses/progress";
import type { CourseData } from "~/lib/courses/types";
import { COURSE_LIMITS, emptyCourseData } from "~/lib/courses/schema";
import { sizeFromForm } from "~/lib/courses/size";
import { SizeChoice } from "~/components/courses/SizeChoice";
import { DesignList } from "~/components/courses/DesignList";
import { Input, Label, PageTitle, Select } from "~/components/ui";
import { EmptyState } from "~/components/EmptyState";
import { useFormToast } from "~/components/Toast";
import { NewDialog } from "~/components/connections/NewDialog";
import { useT } from "~/lib/i18n/useT";
import { getMessages } from "~/lib/i18n";
import { getLocale } from "~/lib/i18n/locale.server";

export function meta() {
  return [{ title: "Ontwerpen — LimeOnIt" }];
}

/** The findings and how far the course is, for one line in the list. */
function progressSummary(data: CourseData) {
  const findings = checkAlignment(data);
  const { complete, total, next } = courseProgress(data, findings);
  return { findings: findings.length, progress: { complete, total, next: next?.id ?? null } };
}

export async function loader({ request }: Route.LoaderArgs) {
  const user = await requireCourseUser(request);
  const [active, archived] = await Promise.all([
    listCourses(user.id),
    listCourses(user.id, { archived: "only" }),
  ]);
  const courses = active.map((c) => ({
    id: c.id,
    name: c.name,
    // A course, workshop, single lesson or single test (design routes, part 4).
    size: c.data.size ?? "course",
    // A course the viewer works on with a colleague (BESLUIT-2026-11-10-5); null = their own.
    ownerName: c.ownerId === user.id ? null : c.ownerName,
    role: c.role,
    // Duplicate and archive: the owner or a co-owner (`designListAction`).
    manage: c.role !== "editor",
    outcomes: c.data.outcomes.length,
    ...progressSummary(c.data),
  }));
  const profiles = (await listProfiles(user.id)).map((p) => ({ id: p.id, name: p.name }));
  // "Van mijn team" (P28.4): colleagues' courses shared with the viewer's teams.
  // A course the viewer already edits is in their own list, not again here.
  const mine = new Set([...active, ...archived].map((c) => c.id));
  const shared = (await sharedWithMe(user, "course")).filter((s) => !mine.has(s.id));
  return {
    courses,
    // Out of the list, not gone: open, restore or (the owner) delete.
    archived: archived.map((c) => ({
      id: c.id,
      name: c.name,
      size: c.data.size ?? "course",
      owner: c.role === "owner",
      manage: c.role !== "editor",
    })),
    profiles,
    shared,
  };
}

export async function action({ request }: Route.ActionArgs) {
  const user = await requireCourseUser(request);
  const fd = await request.formData();
  const m = getMessages(getLocale(request)).courses;
  const row = await designListAction(request, user, fd);
  if (row) return row;
  const intent = fd.get("intent");
  if (intent === "delete") {
    const deleted = await deleteCourse(user.id, String(fd.get("id") ?? ""));
    return deleted
      ? { ok: true as const, intent: "delete" as const }
      : { ok: false as const, error: m.errorNotFound };
  }
  if (intent === "copy-shared") {
    const copyId = await copySharedItem(user.id, "course", String(fd.get("id") ?? ""));
    if (!copyId)
      return { ok: false as const, error: getMessages(getLocale(request)).sharing.errorNotFound };
    return redirect(`/courses/${copyId}`);
  }
  if (intent === "create") {
    const name = String(fd.get("name") ?? "").trim();
    if (!name || name.length > COURSE_LIMITS.title)
      return { ok: false as const, error: m.errorName };
    const contextProfileId = String(fd.get("contextProfileId") ?? "") || null;
    // The size of the design (design routes, step 6): a course, workshop, lesson or test.
    const size = sizeFromForm(fd.get("size"));
    if (size === null) return { ok: false as const, error: m.errorInvalid };
    const data = size ? { ...emptyCourseData(), size } : undefined;
    const course = await createCourse(user.id, { name, contextProfileId, data }).catch(() => null);
    if (!course) return { ok: false as const, error: m.errorInvalid };
    return redirect(`/courses/${course.id}`);
  }
  return { ok: false as const, error: m.errorInvalid };
}

export default function CourseList({ loaderData }: Route.ComponentProps) {
  const t = useT();
  const c = t.courses;
  const id = useId();
  const actionData = useActionData<typeof action>();
  useFormToast(actionData, {
    result: (d) => {
      if (!d) return null;
      if (!d.ok) return { variant: "error", message: d.error };
      return { variant: "success", message: "message" in d ? d.message : c.toastDeleted };
    },
  });
  const { courses, archived = [], profiles, shared = [] } = loaderData;

  return (
    <div className="w-full min-w-0">
      <PageTitle>{c.heading}</PageTitle>
      <p className="mt-2 max-w-[65ch] text-slate-600">{c.intro}</p>
      <p className="mt-2 text-sm">
        <Link
          to="/help/courses"
          className="font-medium text-violet-700 underline underline-offset-2"
        >
          {c.help}
        </Link>
        <span aria-hidden> · </span>
        <Link to="/programmes" className="font-medium text-violet-700 underline underline-offset-2">
          {t.programmes.navLink}
        </Link>
      </p>

      <div className="mt-6 flex justify-end">
        <NewDialog
          triggerLabel={c.createTitle}
          triggerId={`${id}-new`}
          title={c.createTitle}
          intent="create"
          submitLabel={c.create}
        >
          <div>
            <Label htmlFor={`${id}-name`}>{c.name}</Label>
            <Input
              id={`${id}-name`}
              name="name"
              required
              maxLength={COURSE_LIMITS.title}
              placeholder={c.namePlaceholder}
              className="mt-1"
              data-autofocus
            />
          </div>
          <div>
            <Label htmlFor={`${id}-profile`}>{c.profile}</Label>
            <Select id={`${id}-profile`} name="contextProfileId" className="mt-1">
              <option value="">{c.profileNone}</option>
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </div>
          <SizeChoice legend={c.size.create} />
        </NewDialog>
      </div>

      {courses.length === 0 && archived.length === 0 && (
        <EmptyState
          icon={<GraduationCap aria-hidden />}
          title={c.emptyTitle}
          body={c.emptyBody}
          action={{
            label: c.createTitle,
            onClick: () => document.getElementById(`${id}-new`)?.click(),
          }}
        />
      )}
      <DesignList courses={courses} archived={archived} />
      <SharedWithMe items={shared} viewHref={(id) => `/courses/shared/${id}`} />
    </div>
  );
}
