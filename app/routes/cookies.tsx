import type { Route } from "./+types/cookies";
import { Card, PageTitle } from "~/components/ui";
import { DEFAULT_LOCALE, getMessages, type Locale } from "~/lib/i18n";
import { useT } from "~/lib/i18n/useT";

export function meta({ matches }: Route.MetaArgs) {
  const root = matches.find((m) => m?.id === "root")?.loaderData as { locale?: Locale } | undefined;
  const m = getMessages(root?.locale ?? DEFAULT_LOCALE);
  return [{ title: `${m.pages.cookies.heading} — ${m.appName}` }];
}

export default function Cookies() {
  const t = useT();
  return (
    <div className="w-full min-w-0 max-w-3xl">
      <PageTitle>{t.pages.cookies.heading}</PageTitle>
      <p className="mt-3 text-slate-600">{t.pages.cookies.intro}</p>
      <Card className="mt-6 p-5">
        <p className="text-sm text-slate-500">{t.pages.cookies.placeholder}</p>
      </Card>
    </div>
  );
}
