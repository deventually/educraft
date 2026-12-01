import { Outlet, useLocation } from "react-router";
import type { Route } from "./+types/admin";
import { isOwner, requireRole } from "~/server/auth.server";
import { adminHealth } from "~/server/health.server";
import { gateHealth } from "~/server/repositories/gateCounts.server";
import { DEFAULT_LOCALE, getMessages, type Locale } from "~/lib/i18n";
import { useT } from "~/lib/i18n/useT";
import { HelpLink } from "~/components/HelpLink";
import { adminMenu } from "~/lib/nav/menu";
import { PageTitle } from "~/components/ui";
import { AdminFrame } from "~/components/admin/AdminFrame";

export function meta({ matches }: Route.MetaArgs) {
  const root = matches.find((m) => m?.id === "root")?.loaderData as { locale?: Locale } | undefined;
  const m = getMessages(root?.locale ?? DEFAULT_LOCALE);
  return [{ title: `${m.admin.console.title} — ${m.appName}` }];
}

/**
 * Admin console layout (Phase 4; one frame for every admin page since stuk 11 of "Helder").
 * Gates the whole section on `requireRole("admin")` — and every child loader/action repeats
 * the check, because loaders run in parallel and a nested loader must not trust the layout ran
 * first. Left the one menu of Beheer, with one line under it that says in words whether all is
 * well (the health panel itself is on the overview). Right the page: a title with one line on
 * what it is for, both from the menu data, then the page. A page below the menu (one person)
 * brings its own title. Whether the viewer is the owner: only the owner sees "Recente fouten".
 */
export async function loader({ request }: Route.LoaderArgs) {
  const admin = await requireRole(request, "admin");
  return { health: adminHealth(), gate: await gateHealth(), isOwner: await isOwner(admin) };
}

export default function AdminLayout({ loaderData }: Route.ComponentProps) {
  const t = useT();
  const { pathname } = useLocation();
  const here = pathname.replace(/\/+$/, "") || "/";
  const page = adminMenu(t, { isOwner: loaderData.isOwner })
    .flatMap((g) => g.links)
    .find((link) => link.to === here);

  return (
    <AdminFrame data={loaderData}>
      {page && (
        <header className="flex flex-wrap items-end gap-x-5 gap-y-2">
          <div className="min-w-[min(100%,300px)] flex-1">
            <PageTitle>{page.label}</PageTitle>
            {page.description && (
              <p className="mt-2 max-w-[70ch] text-slate-600">{page.description}</p>
            )}
          </div>
          <HelpLink topic="admin" />
        </header>
      )}
      <Outlet />
    </AdminFrame>
  );
}
