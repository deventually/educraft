import { index, prefix, route } from "@react-router/dev/routes";
import type { RouteArea } from "./types";

/** BDB/BKE workplace (brief P25). */
export const portfolio: RouteArea = {
  // 25.3: dossier list, overview, framework, one outcome.
  shell: [
    ...prefix("portfolio", [
      index("routes/portfolio._index.tsx"),
      route(":id", "routes/portfolio.$id.tsx"),
      route(":id/framework", "routes/portfolio.$id.framework.tsx"),
      // Step 4 of the guided route: the start wizard (track, framework, anchors, planning).
      route(":id/start", "routes/portfolio.$id.start.tsx"),
      route(":id/outcome/:outcomeId", "routes/portfolio.$id.outcome.$outcomeId.tsx"),
      // Evidence in one go: many files, a proposal per file, one list to confirm.
      route(":id/evidence", "routes/portfolio.$id.evidence.tsx"),
      // Quotes from feedback per criterion: proposed by LimeOnIt, chosen by the candidate.
      route(":id/quotes", "routes/portfolio.$id.quotes.tsx"),
      // 29.3: the rehearsal assessment, from step 5 only.
      route(":id/rehearsal", "routes/portfolio.$id.rehearsal.tsx"),
    ]),
  ],
  // Resource route (no UI) — a dossier as a Word (.docx) download (P25.6).
  standalone: [
    route("portfolio/:id/export", "routes/portfolio.$id.export.tsx"),
    // PDF: the dossier as a print page, outside the app shell (like P30.2).
    route("portfolio/:id/print", "routes/portfolio.$id.print.tsx"),
    // De rode draad: the chapters read side by side, called from Inleveren (BDB/BKE step 7).
    route("portfolio/:id/coherence", "routes/portfolio.$id.coherence.tsx"),
  ],
};
