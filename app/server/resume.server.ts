import type { Tool } from "~/lib/registry/types";
import { modeOf } from "~/lib/registry/modes";
import { resumeMemory } from "~/lib/tool/resume";
import { getGeneration, listToolGenerations } from "./repositories/generations.server";

/**
 * Going on from "Mijn werk" (`?resume=<id>`): the caller's own saved work of this tool, as the
 * workspace's starting memory, and the entry a new result becomes a version of. Anything else (someone else's work, another tool's) is null:
 * the page opens empty, with no error and nothing given away.
 */
export async function resumeFor(
  userId: string,
  tool: Pick<Tool, "slug" | "mode" | "chat" | "stages" | "inputs">,
  search: URLSearchParams,
): Promise<{ memory: unknown; entryId: string } | null> {
  const id = search.get("resume");
  if (!id) return null;
  const row = await getGeneration(userId, id);
  if (!row || row.toolSlug !== tool.slug) return null;
  // A multi-step run is saved per step: the other steps come from the same tool's rows.
  const others =
    modeOf(tool).kind === "multiStage"
      ? (await listToolGenerations(userId, tool.slug, 100)).filter((r) => r.id !== row.id)
      : [];
  // What the tool makes next is the next version of the same piece of work.
  return { memory: resumeMemory(tool, [row, ...others]), entryId: row.entryId ?? row.id };
}
