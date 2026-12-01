import type { Route } from "./+types/portfolio.$id.coherence";
import { coherenceAction } from "~/server/portfolioCoherence.server";

/**
 * Resource route (no UI): POST /portfolio/:id/coherence → de rode draad over the whole dossier
 * (BDB/BKE step 7), called from Inleveren. Advice only; nothing is stored.
 */
export async function action({ request, params }: Route.ActionArgs) {
  return coherenceAction(request, params.id);
}
