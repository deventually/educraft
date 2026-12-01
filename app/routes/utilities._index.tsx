import type { Route } from "./+types/utilities._index";
import { requireFeatureUser } from "~/server/features.server";
import { UTILITIES } from "~/lib/utilities";
import { UtilityCard } from "~/components/utilities/UtilityCard";
import { useT } from "~/lib/i18n/useT";
import { DEFAULT_LOCALE, getMessages, type Locale } from "~/lib/i18n";
import { HelpLink } from "~/components/HelpLink";
import { PageTitle } from "~/components/ui";

export async function loader({ request }: Route.LoaderArgs) {
  await requireFeatureUser(request, "utilities");
  return null;
}

export function meta({ matches }: Route.MetaArgs) {
  const root = matches.find((m) => m?.id === "root")?.loaderData as { locale?: Locale } | undefined;
  return [{ title: `${getMessages(root?.locale ?? DEFAULT_LOCALE).utilities.heading} — LimeOnIt` }];
}

/** All utilities (P23): teacher tools without AI. Always on, no admin switch. */
export default function UtilitiesIndex() {
  const t = useT();
  return (
    <div>
      <div className="mb-8">
        <PageTitle>{t.utilities.heading}</PageTitle>
        <p className="mt-3 max-w-[60ch] text-pretty text-slate-600">{t.utilities.intro}</p>
        <HelpLink topic="utilities" />
      </div>
      <ul className="grid list-none gap-5 p-0 [grid-template-columns:repeat(auto-fill,minmax(min(260px,100%),1fr))]">
        {UTILITIES.map((u) => (
          <li key={u.id}>
            <UtilityCard utility={u} headingLevel={2} />
          </li>
        ))}
      </ul>
    </div>
  );
}
