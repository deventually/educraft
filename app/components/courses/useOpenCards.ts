/**
 * Which cards of the design board are open (new design, stuk 8). Kept by the board, not by a
 * card, so a card stays open when it moves to another week (and so remounts). A card opens by
 * itself when the address points at it (`#item-<id>`, as "Los op met" and the progress steps
 * link) and when it is the one item just added; a batch (an applied proposal) stays closed.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router";

export function useOpenCards(ids: string[]) {
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const add = useCallback((id: string) => setOpen((s) => new Set(s).add(id)), []);
  const { hash } = useLocation();
  useEffect(() => {
    const id = /^#item-(.+)$/.exec(hash)?.[1];
    if (id) add(decodeURIComponent(id));
  }, [hash, add]);
  const known = useRef<Set<string> | null>(null);
  const key = ids.join("\n");
  useEffect(() => {
    const now = key ? key.split("\n") : [];
    const before = known.current;
    known.current = new Set(now);
    if (!before) return;
    const [added, ...more] = now.filter((id) => !before.has(id));
    if (added && more.length === 0) add(added);
  }, [key, add]);
  return {
    isOpen: (id: string) => open.has(id),
    toggle: (id: string) =>
      setOpen((s) => {
        const next = new Set(s);
        if (!next.delete(id)) next.add(id);
        return next;
      }),
  };
}
