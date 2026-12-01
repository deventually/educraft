/**
 * De rode draad (BDB/BKE step 7), the server half: one model call over all chapters, and only
 * what the code can find word for word in them comes back. Advice only: nothing is stored and no
 * chapter changes. The call leaves through the anonymiseerpoort like the whole-dossier review
 * (`callPortfolioModel`). Pure checks live in `~/lib/portfolio/coherence`.
 */
import { getMessages } from "~/lib/i18n";
import { getLocale } from "~/lib/i18n/locale.server";
import {
  buildCoherenceMessage,
  COHERENCE_PROMPT_ID,
  type CoherenceFinding,
  coherenceReady,
  parseCoherenceAnswer,
} from "~/lib/portfolio/coherence";
import { loadDossier } from "./portfolio.server";
import { callPortfolioModel, quotaGate } from "./portfolioAi.server";

export type CoherenceResult =
  | {
      ok: true;
      findings: CoherenceFinding[];
      /** Findings the code left out: a quote not word for word in its chapter. */
      dropped: number;
    }
  | { ok: false; error: string };

export async function coherenceAction(
  request: Request,
  id: string | undefined,
): Promise<CoherenceResult> {
  const { user, dossier } = await loadDossier(request, id);
  const locale = getLocale(request);
  const m = getMessages(locale);
  const d = dossier.data;
  if (!coherenceReady(d)) return { ok: false, error: m.portfolioCoherence.errors.notReady };
  if (await quotaGate(user)) return { ok: false, error: m.portfolioBatch.errors.quota };
  const answer = await callPortfolioModel(
    user,
    COHERENCE_PROMPT_ID,
    buildCoherenceMessage(d),
    locale,
    3_000,
    "portfolio-coherence",
  );
  const parsed = parseCoherenceAnswer(answer?.text ?? null, d);
  if (!parsed) return { ok: false, error: m.portfolioCoherence.errors.failed };
  return { ok: true, ...parsed };
}
