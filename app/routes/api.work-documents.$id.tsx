import type { Route } from "./+types/api.work-documents.$id";
import { requireUser } from "~/server/auth.server";
import { openWorkDocument } from "~/server/repositories/workDocuments.server";

/**
 * Resource route (no UI): one kept original of the teacher's own student work, opened for
 * going on in the tool (BESLUIT-2026-12-01-2). Never cached; never shown inline.
 */
export async function loader({ request, params }: Route.LoaderArgs) {
  const user = await requireUser(request);
  const file = await openWorkDocument(user.id, params.id);
  if (!file) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(file.bytes), {
    headers: {
      "Content-Type": file.type,
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
