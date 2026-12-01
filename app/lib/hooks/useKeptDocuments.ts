import { useEffect, useRef, useState } from "react";
import type { Tool } from "~/lib/registry/types";
import { useSeededDocuments } from "./useEntryMemory";

/**
 * The originals of student work in a tool's workspace (`kind: "document"` fields), by field.
 * They are shown beside the result (DocumentViewer) and, for a tool that handles student work,
 * kept with the saved work so going on from "Mijn werk" brings them back
 * (BESLUIT-2026-12-01-2): sealed on the server, only the teacher's own. What goes to the AI is
 * still only the anonymised text. Originals taken up again are not sent a second time.
 */
export function useKeptDocuments(
  tool: Pick<Tool, "handlesStudentWork" | "inputs">,
  trackId: string | undefined,
) {
  const seeded = useSeededDocuments();
  const [originals, setOriginals] = useState<Record<string, File[]>>({});
  // Fields whose files came back from the server and were not replaced since.
  const restored = useRef(new Set<string>());

  useEffect(() => {
    if (seeded.length === 0) return;
    let live = true;
    void Promise.all(
      seeded.map(async (d) => {
        const res = await fetch(`/api/work-documents/${encodeURIComponent(d.id)}`);
        if (!res.ok) return null;
        return { field: d.field, file: new File([await res.blob()], d.name, { type: d.type }) };
      }),
    ).then((found) => {
      if (!live) return;
      const byField: Record<string, File[]> = {};
      for (const f of found) if (f) byField[f.field] = [...(byField[f.field] ?? []), f.file];
      for (const field of Object.keys(byField)) restored.current.add(field);
      setOriginals((prev) => ({ ...byField, ...prev }));
    });
    return () => {
      live = false;
    };
  }, [seeded]);

  function onFiles(field: string, files: File[]) {
    restored.current.delete(field);
    setOriginals((prev) => ({ ...prev, [field]: files }));
  }

  /** Keep the new originals and the names with the saved work `generationId`. */
  function keep(generationId: string | null | undefined, codes: Record<string, string>) {
    const field = tool.inputs.find((f) => f.kind === "document")?.name;
    if (!tool.handlesStudentWork || !generationId || !field) return;
    const files = restored.current.has(field) ? [] : (originals[field] ?? []);
    const hasCodes = Object.keys(codes).length > 0;
    if (files.length === 0 && !hasCodes) return;
    const form = new FormData();
    form.set("generationId", generationId);
    form.set("field", field);
    for (const file of files) form.append("file", file);
    if (hasCodes) form.set("codes", JSON.stringify(codes));
    if (trackId) form.set("trackId", trackId);
    void fetch("/api/work-documents", { method: "POST", body: form }).catch(() => {});
  }

  return { originals, onFiles, keep };
}
