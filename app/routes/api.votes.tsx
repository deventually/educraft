import type { Route } from "./+types/api.votes";
import { requireUser } from "~/server/auth.server";
import { roomsOfTenant } from "~/server/voteRooms.server";
import { readVoteCode } from "~/lib/vote/code";
import { TeacherVoteSchema } from "~/lib/vote/schema";

/**
 * Resource route (no UI): the teacher's side of live voting (BESLUIT-2026-12-08-1). A room is
 * the caller's own; anyone else's answers as not found.
 */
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
    case "open":
      return Response.json(rooms.open(user.id, a.key));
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
