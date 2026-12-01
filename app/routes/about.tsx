import { useId } from "react";
import type { Route } from "./+types/about";
import { requireUser } from "~/server/auth.server";
import { BOOK, LICENSE_URL } from "~/lib/prompts/attribution";
import { Card, PageTitle } from "~/components/ui";
import { useT } from "~/lib/i18n/useT";
import { fmt } from "~/lib/i18n/format";

export async function loader({ request }: Route.LoaderArgs) {
  await requireUser(request);
  return {};
}

const linkClass =
  "text-violet-700 underline underline-offset-2 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2";

export default function About() {
  const t = useT();
  const originId = useId();
  const creditId = useId();
  return (
    <div className="w-full min-w-0 max-w-3xl">
      <PageTitle>{t.about.heading}</PageTitle>
      <div className="mt-3 space-y-3 text-slate-600">
        <p>{t.about.intro}</p>
        <p>{t.about.introDecides}</p>
      </div>

      <section aria-labelledby={originId} className="mt-8">
        <h2 id={originId} className="font-display text-lg font-semibold text-slate-900">
          {t.about.originHeading}
        </h2>
        <p className="mt-2 text-slate-600">
          {t.about.originBody1} <span className="italic">{BOOK.bookTitle}</span>{" "}
          {fmt(t.about.originBody2, { editor: BOOK.editor, year: BOOK.year })}
        </p>
      </section>

      <Card className="mt-6 p-5">
        <section aria-labelledby={creditId}>
          <h2 id={creditId} className="font-semibold text-slate-900">
            {t.about.creditHeading}
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            {t.about.creditPrompts} <span className="italic">{BOOK.bookTitle}</span> ({BOOK.editor},{" "}
            {BOOK.year}), {t.about.creditDoi}{" "}
            <a href={`https://doi.org/${BOOK.doi}`} className={linkClass}>
              {BOOK.doi}
            </a>
            , {t.about.creditLicensed}{" "}
            <a href={LICENSE_URL} target="_blank" rel="noreferrer" className={linkClass}>
              {BOOK.license}
            </a>
            . {t.about.creditChanges}
          </p>
        </section>
      </Card>
    </div>
  );
}
