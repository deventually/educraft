import type { Route } from "./+types/api.votes";
import { renderSVG } from "uqr";
import { requireUser } from "~/server/auth.server";
import { env } from "~/server/env.server";
import { currentTenant, tenantOrigin } from "~/server/tenants.server";
import { roomsOfTenant } from "~/server/voteRooms.server";
import { readVoteCode } from "~/lib/vote/code";
import { TeacherVoteSchema } from "~/lib/vote/schema";

/**
 * Resource route (no UI): the teacher's side of live voting (BESLUIT-2026-12-08-1). A room is
 * the caller's own; anyone else's answers as not found.
 */
/** Where the QR on the presenter screen leads: this institution's ballot for `code`. */
function linkOf(code: string) {
  const url = `${tenantOrigin(currentTenant(), env.APP_ORIGIN)}/vote/${code}`;
  const svg = renderSVG(url, { border: 2 });
  return { url, qr: `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}` };
}

const notFound = () => Response.json({ ok: false }, { status: 404 });

export async function loader({ request }: Route.LoaderArgs) {
  const user = await requireUser(request);
  const code = readVoteCode(new URL(request.url).searchParams.get("code") ?? "");
  const view = code ? roomsOfTenant().view(user.id, code) : null;
  return view ? Response.json(view) : notFound();
}

export async function action({ request }: Route.ActionArgs) {
  const user = await requireUser(request);
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return Response.json({ ok: false }, { status: 400 });
  }
  const parsed = TeacherVoteSchema.safeParse(raw);
  if (!parsed.success) return Response.json({ ok: false }, { status: 400 });

  const rooms = roomsOfTenant();
  const a = parsed.data;
  switch (a.intent) {
    case "open": {
      const view = rooms.open(user.id, a.key);
      return Response.json({ ...view, ...linkOf(view.code) });
    }
    case "close":
      rooms.close(user.id, a.code);
      return Response.json({ ok: true });
    default: {
      const view =
        a.intent === "ask"
          ? rooms.ask(user.id, a.code, a.question)
          : a.intent === "stop"
            ? rooms.stop(user.id, a.code)
            : rooms.reveal(user.id, a.code, a.on);
      return view ? Response.json(view) : notFound();
    }
  }
}
