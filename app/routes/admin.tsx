import { Link, NavLink, Outlet, useLocation } from "react-router";
import type { Route } from "./+types/admin";
import { isOwner, requireRole } from "~/server/auth.server";
import { adminHealth } from "~/server/health.server";
import { gateHealth } from "~/server/repositories/gateCounts.server";
import { DEFAULT_LOCALE, getMessages, type Locale } from "~/lib/i18n";
import { fmt } from "~/lib/i18n/format";
import { healthAlerts } from "~/lib/health";
import { useT } from "~/lib/i18n/useT";
import { cn } from "~/lib/utils";
import { HelpLink } from "~/components/HelpLink";
import { adminMenu } from "~/lib/nav/menu";
import { PageTitle } from "~/components/ui";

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

const sideLink =
  "inline-flex min-h-[38px] items-center whitespace-nowrap rounded-xl px-3 text-[14.5px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600 lg:flex lg:whitespace-normal";

export default function AdminLayout({ loaderData }: Route.ComponentProps) {
  const t = useT();
  const { pathname } = useLocation();
  const groups = adminMenu(t, { isOwner: loaderData.isOwner });
  const here = pathname.replace(/\/+$/, "") || "/";
  const page = groups.flatMap((g) => g.links).find((link) => link.to === here);
  const alerts = healthAlerts(loaderData.health, loaderData.gate);
  const status = t.admin.console.status;

  return (
    <div className="grid w-full min-w-0 items-start gap-6 lg:grid-cols-[14.5rem_minmax(0,1fr)] lg:gap-10">
      {/* The menu of Beheer, in the groups of `adminMenu`: a sidebar with headings on lg+, one
          row that scrolls sideways below. */}
      <nav aria-label={t.admin.console.sectionNav} className="flex min-w-0 flex-col gap-2">
        <div className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1.5 lg:mx-0 lg:flex-col lg:gap-0.5 lg:overflow-visible lg:px-0 lg:pb-0">
          {groups.map((group, i) => {
            const headingId = `admin-section-${i}`;
            return (
              <div key={headingId} className="flex shrink-0 lg:block">
                {group.heading && (
                  <p
                    id={headingId}
                    className="hidden px-3 pb-1.5 pt-4 text-xs font-semibold uppercase tracking-[0.08em] text-slate-500 lg:block"
                  >
                    {group.heading}
                  </p>
                )}
                <ul
                  aria-labelledby={group.heading ? headingId : undefined}
                  className="flex gap-1 lg:flex-col lg:gap-0.5"
                >
                  {group.links.map((link) => (
                    <li key={link.to} className="shrink-0">
                      <NavLink
                        to={link.to}
                        end={link.end}
                        className={({ isActive }) =>
                          cn(
                            sideLink,
                            isActive
                              ? "bg-white font-semibold text-slate-900 shadow-[0_1px_2px_rgb(20_26_16/0.08),inset_3px_0_0_var(--color-lime-deep)]"
                              : "bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-slate-900 lg:bg-transparent lg:hover:bg-slate-100",
                          )
                        }
                      >
                        {link.label}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
        <Link
          to="/admin"
          className="flex items-center gap-2 border-t border-slate-200 px-3 py-3 text-[13px] text-slate-600 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600 lg:mt-3"
        >
          <span
            aria-hidden
            className={cn(
              "size-2 shrink-0 rounded-full",
              alerts.length ? "bg-amber-500" : "bg-violet-500",
            )}
          />
          {[
            ...(alerts.length ? alerts.map((alert) => status[alert]) : [status.ok]),
            fmt(status.version, { version: loaderData.health.version }),
          ].join(" · ")}
        </Link>
      </nav>

      <div className="flex min-w-0 flex-col gap-6">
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
      </div>
    </div>
  );
}
