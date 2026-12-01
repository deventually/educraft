/**
 * Pure helpers for the red-thread eval (`npm run eval:coherence`): turn a case into a dossier
 * with one chapter per learning outcome, and score the checked answer deterministically (no
 * judge model).
 */
import { COHERENCE_PROMPT_ID, type CoherenceFinding } from "../app/lib/portfolio/coherence";
import type { DossierData } from "../app/lib/portfolio/types";

export interface CoherenceCase {
  id: string;
  description?: string;
  locale: "nl" | "en";
  chapters: { code: string; title: string; text: string }[];
  /**
   * A finding of one of `kinds` whose quotes stand in every chapter of `chapters` (counted from
   * 1), and, with `contains`, one quote holding that text.
   */
  mustFind: { kinds: CoherenceFinding["kind"][]; chapters: number[]; contains?: string }[];
  /** At most this many findings in all (a consistent dossier: 0). Default: no cap. */
  maxFindings?: number;
}

const outcomeId = (i: number) => `eval-lu${i + 1}`;

export function caseToDossier(c: CoherenceCase): DossierData {
  return {
    tracks: ["bdb"],
    framework: {
      institution: "Hogeschool Voorbeeld",
      confirmedAt: 1,
      outcomes: c.chapters.map((ch, i) => ({
        id: outcomeId(i),
        code: ch.code,
        title: ch.title,
        criteria: [],
        requiredEvidence: [],
      })),
      requirements: {},
    },
    status: {},
    evidence: [],
    chapters: c.chapters.map((ch, i) => ({
      id: `eval-ch${i + 1}`,
      outcomeId: outcomeId(i),
      text: ch.text,
      aiDrafted: false,
    })),
    references: [],
    coachMode: "coach",
    aiLog: [],
  };
}

export interface CoherenceScore {
  caseId: string;
  parse: boolean;
  findings: number;
  /** Findings the code dropped (a quote not word for word, an unknown chapter). Should be 0. */
  dropped: number;
  /** 0–1: share of the planted findings found. */
  found: number;
  /** Findings that match nothing planted. */
  extra: number;
  pass: boolean;
}

const low = (s: string) => s.toLowerCase();

function matches(m: CoherenceCase["mustFind"][number], f: CoherenceFinding): boolean {
  const where = new Set(f.quotes.map((q) => q.outcomeId));
  return (
    m.kinds.includes(f.kind) &&
    m.chapters.every((n) => where.has(outcomeId(n - 1))) &&
    (!m.contains || f.quotes.some((q) => low(q.text).includes(low(m.contains ?? ""))))
  );
}

export function scoreCoherenceCase(
  c: CoherenceCase,
  _d: DossierData,
  r: { findings: CoherenceFinding[]; dropped: number } | null,
): CoherenceScore {
  if (!r)
    return { caseId: c.id, parse: false, findings: 0, dropped: 0, found: 0, extra: 0, pass: false };
  const hits = c.mustFind.filter((m) => r.findings.some((f) => matches(m, f))).length;
  const found = c.mustFind.length ? hits / c.mustFind.length : 1;
  const extra = r.findings.filter((f) => !c.mustFind.some((m) => matches(m, f))).length;
  const withinCap = c.maxFindings === undefined || r.findings.length <= c.maxFindings;
  return {
    caseId: c.id,
    parse: true,
    findings: r.findings.length,
    dropped: r.dropped,
    found,
    extra,
    pass: found === 1 && r.dropped === 0 && withinCap && (c.maxFindings !== undefined || extra === 0),
  };
}

const pct = (n: number) => `${Math.round(n * 100)} %`;

export function coherenceReportMarkdown(r: {
  date: string;
  model: string;
  repeat: number;
  rows: CoherenceScore[];
}): string {
  const passed = r.rows.filter((x) => x.pass).length;
  return [
    `# Eval: de rode draad (${COHERENCE_PROMPT_ID})`,
    "",
    `Datum: ${r.date} · model: \`${r.model}\` · herhalingen: ${r.repeat}`,
    "",
    `**${passed} van ${r.rows.length} geslaagd.** Scoring zonder rechter-model; zie \`evals/portfolio-coherence/rubric.md\`.`,
    "",
    "| case | parse | bevindingen | weggelaten | gevonden | extra | geslaagd |",
    "| --- | --- | --- | --- | --- | --- | --- |",
    ...r.rows.map(
      (x) =>
        `| ${x.caseId} | ${x.parse ? "ja" : "nee"} | ${x.findings} | ${x.dropped} | ${pct(x.found)} | ${x.extra} | ${x.pass ? "✓" : "×"} |`,
    ),
    "",
  ].join("\n");
}
