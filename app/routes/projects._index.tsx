import { Link, useActionData } from "react-router";
import { FolderOpen, Plus } from "lucide-react";
import type { Route } from "./+types/projects._index";
import {
  deleteGeneration,
  getGeneration,
  deleteGenerationEntry,
  listGenerations,
} from "~/server/repositories/generations.server";
import { getLocale } from "~/lib/i18n/locale.server";
import { requireUser } from "~/server/auth.server";
import { listDossiers } from "~/server/repositories/portfolio.server";
import { addGenerationToDossier } from "~/server/evidence.server";
import { portfolioAccess } from "~/server/portfolioAccess.server";
import { courseLinkIntent, loadCourseLinks } from "~/server/courses.server";
import { getToolBySlug } from "~/lib/registry";
import { isToolAvailable } from "~/server/availability.server";
import { workLabel } from "~/lib/tool/workLabel";
import { PageTitle } from "~/components/ui";
import { EmptyState } from "~/components/EmptyState";
import { WorkLibrary } from "~/components/work/WorkLibrary";
import { useFormToast } from "~/components/Toast";
import { useT } from "~/lib/i18n/useT";
import { todayIn } from "~/lib/calendar/weeks";
import { groupVersions, workKindOf } from "~/lib/work/library";
import { getTimeZone } from "~/server/repositories/settings.server";
import { forgetDocumentsOfGoneWork } from "~/server/repositories/workDocuments.server";
import {
  forgetTitleOfGoneWork,
  listWorkTitles,
  setWorkTitle,
} from "~/server/repositories/workTitles.server";
import { getMessages } from "~/lib/i18n";
import { HelpLink } from "~/components/HelpLink";

/** Once no version of a piece of work is left: its title and kept student work go too. */
async function forgetGoneWork(userId: string, entry: string) {
  await forgetTitleOfGoneWork(userId, entry);
  await forgetDocumentsOfGoneWork(userId, entry);
}

export async function action({ request }: Route.ActionArgs) {
  const user = await requireUser(request);
  const fd = await request.formData();
  const linked = await courseLinkIntent(request, user.id, fd);
  if (linked) return linked;
  if (fd.get("intent") === "delete") {
    // One version (the newest too): the others stay; with the last one goes its title.
    // The entry comes from the caller's own row, never from the form.
    const row = await getGeneration(user.id, String(fd.get("id") ?? ""));
    await deleteGeneration(user.id, String(fd.get("id")));
    if (row) await forgetGoneWork(user.id, row.entryId ?? row.id);
    return { ok: true, intent: "delete" };
  }
  if (fd.get("intent") === "deleteEntry") {
    // A piece of work with all its versions; only the caller's own (in the repository).
    const entry = String(fd.get("id") ?? "");
    await deleteGenerationEntry(user.id, entry);
    await forgetGoneWork(user.id, entry);
    return { ok: true, intent: "delete" };
  }
  if (fd.get("intent") === "rename") {
    // A title of the teacher's own, for every version of the work; empty = the chosen one.
    const named = await setWorkTitle(
      user.id,
      String(fd.get("id") ?? ""),
      String(fd.get("title") ?? ""),
    );
    return named
      ? { ok: true, intent: "rename" }
      : { ok: false, error: getMessages(getLocale(request)).projects.renameRefused };
  }
  if (fd.get("intent") === "addToDossier") {
    // "Voeg toe aan dossier" (P25, 25.3): the output becomes unlinked evidence;
    // the teacher links it to criteria on the outcome page.
    const added = await addGenerationToDossier(
      user,
      { generationId: String(fd.get("id") ?? ""), dossierId: String(fd.get("dossierId") ?? "") },
      getLocale(request),
    );
    return added.ok ? { ok: true, intent: "addToDossier" } : added;
  }
  return { ok: false };
}

export async function loader({ request }: Route.LoaderArgs) {
  const user = await requireUser(request);
  const [links, timeZone, titles] = await Promise.all([
    loadCourseLinks(user.id),
    getTimeZone(),
    listWorkTitles(user.id),
  ]);
  const rows = await listGenerations(user.id, 100);
  // Going on in the tool: only where the tool still exists and is on for this teacher.
  const available = new Map<string, boolean>();
  for (const slug of new Set(rows.map((g) => g.toolSlug))) {
    const tool = getToolBySlug(slug);
    available.set(slug, !!tool && (await isToolAvailable(user, tool)));
  }
  // One piece of work per entry: its newest version, with the earlier ones folded under it.
  const generations = groupVersions(rows)
    .slice(0, 50)
    .map(({ entryId, latest: g, earlier }) => {
      const tool = getToolBySlug(g.toolSlug);
      return {
        entryId,
        earlier: earlier.map((v) => ({
          id: v.id,
          stageId: v.stageId,
          model: v.model,
          outputLanguage: v.outputLanguage,
          outputMarkdown: v.outputMarkdown,
          createdAt: v.createdAt,
          courseLinks: links.byGeneration[v.id] ?? [],
        })),
        id: g.id,
        toolSlug: g.toolSlug,
        toolName: tool?.name ?? g.toolSlug,
        label:
          titles[entryId] ??
          workLabel(tool?.inputs ?? [], parseInput(g.inputJson), g.outputMarkdown),
        kind: workKindOf(tool),
        resumable: available.get(g.toolSlug) ?? false,
        stageId: g.stageId,
        model: g.model,
        outputLanguage: g.outputLanguage,
        outputMarkdown: g.outputMarkdown,
        createdAt: g.createdAt,
        day: todayIn(timeZone, new Date(g.createdAt)),
        courseLinks: links.byGeneration[g.id] ?? [],
      };
    });
  // The BDB/BKE workplace switched off (P27): no "Toevoegen aan dossier".
  const dossiers = (await portfolioAccess(user))
    ? (await listDossiers(user.id)).map((d) => ({ id: d.id, name: d.name }))
    : [];
  return {
    generations,
    dossiers,
    courses: links.targets,
    today: todayIn(timeZone, new Date()),
    timeZone,
  };
}

export default function Projects({ loaderData }: Route.ComponentProps) {
  const t = useT();
  const actionData = useActionData<typeof action>();
  const { generations, dossiers = [], courses = [], today, timeZone } = loaderData;
  useFormToast(actionData, {
    result: (d) => {
      if (!d) return null;
      if (!d.ok) return "error" in d && d.error ? { variant: "error", message: d.error } : null;
      return {
        variant: "success",
        message:
          d.intent === "addToDossier"
            ? t.portfolio.toastAddedToDossier
            : d.intent === "linkCourse"
              ? t.courses.links.toastLinked
              : d.intent === "unlinkCourse"
                ? t.courses.links.toastUnlinked
                : d.intent === "rename"
                  ? t.projects.toastRenamed
                  : t.projects.toastDeleted,
      };
    },
  });
  return (
    <div className="w-full min-w-0">
      <div className="flex flex-wrap items-end gap-x-5 gap-y-3">
        <div className="min-w-[min(100%,300px)] flex-1">
          <PageTitle>{t.nav.projects}</PageTitle>
          <p className="mt-2 text-slate-600">{t.projects.subtitle}</p>
          <HelpLink topic="saved-work" />
        </div>
        {generations.length > 0 && (
          <Link
            to="/tools"
            className="inline-flex h-11 items-center gap-2 rounded-full border border-slate-300 bg-white px-5 text-[15px] font-semibold text-slate-900 hover:border-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2"
          >
            <Plus className="size-4" aria-hidden />
            {t.projects.newWork}
          </Link>
        )}
      </div>

      {generations.length === 0 ? (
        <EmptyState
          icon={<FolderOpen aria-hidden />}
          title={t.projects.emptyTitle}
          body={t.projects.emptyBody}
          action={{ to: "/tools", label: t.projects.emptyAction }}
        />
      ) : (
        <WorkLibrary
          items={generations}
          today={today}
          timeZone={timeZone}
          courses={courses}
          dossiers={dossiers}
        />
      )}
    </div>
  );
}

function parseInput(json: string): unknown {
  try {
    return JSON.parse(json);
  } catch {
    return {};
  }
}
