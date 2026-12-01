import { Link } from "react-router";
import { ArrowRight, Check } from "lucide-react";
import type { Route } from "./+types/admin._index";
import { requireRole } from "~/server/auth.server";
import { adminHealth } from "~/server/health.server";
import { gateHealth } from "~/server/repositories/gateCounts.server";
import { getDivisionKind, listDivisions } from "~/server/repositories/organisation.server";
import { listProgrammes } from "~/server/repositories/programmes.server";
import { listTeams } from "~/server/repositories/teams.server";
import { listUsers } from "~/server/repositories/users.server";
import { setupSteps } from "~/lib/admin/setup";
import { fmt } from "~/lib/i18n/format";
import { useT } from "~/lib/i18n/useT";
import { cn } from "~/lib/utils";
import { Card } from "~/components/ui";
import { HealthPanel } from "~/components/admin/HealthPanel";

/**
 * Beheer → Overzicht en inrichten (plan "eenvoudiger beheer en navigatie", step 2; stuk 11 of
 * "Helder"): where an admin lands. On top the next required setup step; below it the setup list
 * (in which order, what is done, where each step is done), the key numbers, and the health of
 * the instance, which is shown only here. The sidebar is the menu of every admin page.
 */
export async function loader({ request }: Route.LoaderArgs) {
  const admin = await requireRole(request, "admin");
  const [kind, divisions, programmes, teams, users] = await Promise.all([
    getDivisionKind(),
    listDivisions(),
    listProgrammes(admin, 500),
    listTeams(),
    listUsers(),
  ]);
  return {
    health: adminHealth(),
    gate: await gateHealth(),
    counts: {
      users: users.length,
      teams: teams.length,
      programmes: programmes.length,
      divisions: divisions.length,
    },
    steps: setupSteps({
      kindChosen: kind !== null,
      divisions: divisions.length,
      users: users.length,
      teams: teams.length,
      teamsWithoutMembers: teams.filter((team) => team.members.length === 0).length,
      programmes: programmes.length,
      programmesWithoutDivision: programmes.filter((p) => !p.divisionId).length,
      programmesWithoutTeam: programmes.filter((p) => p.teamIds.length === 0).length,
    }),
  };
}

const h2 = "font-display text-lg font-semibold tracking-tight text-slate-900";
const chip = "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold";

export default function AdminOverview({ loaderData }: Route.ComponentProps) {
  const t = useT();
  const s = t.adminSetup;
  const { steps, counts, health, gate } = loaderData;
  const numbers = [
    { key: "users", to: "/admin/users", n: counts.users },
    { key: "teams", to: "/teams", n: counts.teams },
    { key: "programmes", to: "/programmes", n: counts.programmes },
    { key: "divisions", to: "/admin/organisation", n: counts.divisions },
  ] as const;
  const required = steps.filter((step) => !step.optional);
  // "Now": the first required step that is not done. The optional faculty steps never block.
  const next = required.find((step) => !step.done);
  const progress = fmt(s.progress, {
    done: required.filter((step) => step.done).length,
    total: required.length,
  });

  return (
    <div className="flex flex-col gap-6">
      <section
        aria-labelledby="setup-next"
        className="flex flex-wrap items-center gap-6 rounded-[28px] bg-slate-900 p-[clamp(22px,3.4vw,40px)] text-slate-50 shadow-lg"
      >
        <div className="flex min-w-[min(100%,320px)] flex-1 flex-col gap-2.5">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-lime">
            {s.list} · {progress}
          </p>
          <h2
            id="setup-next"
            className="font-display text-[clamp(1.4rem,2.4vw,1.8rem)] font-semibold leading-tight tracking-tight"
          >
            {next ? s.steps[next.id].title : s.allDone.title}
          </h2>
          <p className="max-w-[56ch] text-slate-200">
            {next ? s.steps[next.id].body : s.allDone.body}
          </p>
        </div>
        {next && (
          <Link
            to={next.to}
            className="inline-flex min-h-12 items-center gap-2 rounded-full bg-lime px-6 font-semibold text-lime-ink transition-colors hover:bg-lime-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime"
          >
            {s.steps[next.id].action}
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        )}
      </section>

      <div className="grid items-start gap-5 [grid-template-columns:repeat(auto-fit,minmax(min(100%,380px),1fr))]">
        <Card className="overflow-hidden">
          <section aria-labelledby="setup-heading">
            <div className="px-4 pb-4 pt-5 sm:px-[22px]">
              <h2 id="setup-heading" className={h2}>
                {s.heading}
              </h2>
              <p className="mt-1 max-w-[65ch] text-sm text-slate-600">{s.intro}</p>
            </div>
            <ol aria-label={s.list}>
              {steps.map((step, i) => {
                const text = s.steps[step.id];
                const isNext = step === next;
                return (
                  <li
                    key={step.id}
                    aria-current={isNext ? "step" : undefined}
                    className="flex gap-3.5 border-t border-slate-200 px-4 py-3.5 sm:px-[22px]"
                  >
                    <span
                      aria-hidden
                      className={cn(
                        "grid size-[26px] shrink-0 place-items-center rounded-full text-xs font-bold",
                        step.done
                          ? "bg-violet-600 text-white"
                          : isNext
                            ? "bg-lime text-lime-ink"
                            : "border-[1.5px] border-slate-400 text-slate-600",
                      )}
                    >
                      {step.done ? <Check className="size-3.5" /> : i + 1}
                    </span>
                    <div className="flex min-w-0 flex-col gap-1">
                      <h3 className="font-semibold text-slate-900">{text.title}</h3>
                      <p className="text-sm text-slate-600">{text.body}</p>
                      <p className="flex flex-wrap gap-1.5">
                        <span
                          className={cn(
                            chip,
                            step.done
                              ? "bg-violet-50 text-violet-700"
                              : isNext
                                ? "bg-lime text-lime-ink"
                                : "bg-slate-100 text-slate-700",
                          )}
                        >
                          {step.done ? s.status.done : isNext ? s.status.next : s.status.todo}
                        </span>
                        {step.optional && (
                          <span className={cn(chip, "border border-slate-300 text-slate-700")}>
                            {s.status.optional}
                          </span>
                        )}
                      </p>
                      <Link
                        to={step.to}
                        className="self-start text-sm font-semibold text-violet-700 underline underline-offset-2"
                      >
                        {text.action}
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        </Card>

        <div className="flex flex-col gap-5">
          <section aria-labelledby="numbers-heading" className="flex flex-col gap-3">
            <h2 id="numbers-heading" className={h2}>
              {s.numbers.heading}
            </h2>
            <ul className="grid grid-cols-2 gap-3">
              {numbers.map(({ key, to, n }) => {
                const words = s.numbers[key];
                return (
                  <li key={key}>
                    <Link
                      to={to}
                      className="flex flex-col gap-0.5 rounded-2xl border border-slate-200 bg-white px-[18px] py-4 text-slate-900 transition-colors hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
                    >
                      <span className="font-display text-[1.6rem] font-semibold leading-tight tabular-nums">
                        {n}
                      </span>{" "}
                      <span className="text-sm text-slate-600">
                        {n === 1 ? words.one : words.other}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
          <HealthPanel health={health} gate={gate} />
        </div>
      </div>
    </div>
  );
}
