import type { ToolRef } from "~/lib/registry/courseActions";
import { useT } from "~/lib/i18n/useT";
import { ItemTools } from "./ItemTools";

/**
 * "Verdiep met" on a card of the design (design routes, step 3): the tools that fit a lesson or
 * a test, each opening filled in for this item, the result coming back to it.
 */
export function DeepenWith({
  tools,
  courseId,
  itemId,
  itemTitle,
}: {
  tools: ToolRef[];
  courseId: string;
  itemId: string;
  itemTitle: string;
}) {
  const t = useT();
  if (tools.length === 0) return null;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <span className="text-sm text-slate-600">{t.courseTools.card.deepen}:</span>
      <ItemTools tools={tools} courseId={courseId} itemId={itemId} itemTitle={itemTitle} />
    </div>
  );
}
