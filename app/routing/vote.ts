import { route } from "@react-router/dev/routes";
import type { RouteArea } from "./types";

/**
 * Live voting on statements (BESLUIT-2026-12-08-1): the teacher's resource route, and the
 * ballot a student opens without an account, outside the app shell.
 */
export const vote: RouteArea = {
  standalone: [
    route("api/votes", "routes/api.votes.tsx"),
    // One page: without a code it asks for one, with a code it is the ballot.
    route("vote", "routes/vote.tsx", { id: "vote-enter" }),
    route("vote/:code", "routes/vote.tsx", { id: "vote-ballot" }),
  ],
};
