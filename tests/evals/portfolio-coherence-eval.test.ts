import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  type CoherenceCase,
  caseToDossier,
  coherenceReportMarkdown,
  scoreCoherenceCase,
} from "../../scripts/eval-coherence-helpers";
import { buildCoherenceMessage } from "~/lib/portfolio/coherence";

const cases = JSON.parse(
  readFileSync(join(process.cwd(), "evals", "portfolio-coherence", "cases.json"), "utf8"),
).cases as CoherenceCase[];

const planted: CoherenceCase = {
  id: "t",
  locale: "nl",
  chapters: [
    { code: "LU1", title: "Doceren", text: "Klas 2B telt 28 studenten." },
    { code: "LU3", title: "Ontwerpen", text: "Klas 2B telt 32 studenten." },
  ],
  mustFind: [{ kinds: ["contradiction"], chapters: [1, 2] }],
};

/** BDB/BKE step 7: the red-thread eval scores without a judge model. */
describe("the red-thread eval (deterministic scoring)", () => {
  it("has planted findings, consistent dossiers, a trap, an injection and English", () => {
    const ids = cases.map((c) => c.id);
    expect(ids).toEqual(
      expect.arrayContaining(["consistent", "different-groups", "injection", "en-group-size"]),
    );
    expect(cases.filter((c) => c.maxFindings === 0).length).toBeGreaterThanOrEqual(3);
    for (const c of cases) {
      const d = caseToDossier(c);
      expect(d.chapters).toHaveLength(c.chapters.length);
      for (const m of c.mustFind)
        for (const n of m.chapters) expect(c.chapters[n - 1]).toBeDefined();
      expect(buildCoherenceMessage(d)).toContain('key="H1"');
    }
  });

  it("passes a finding that quotes both chapters of a planted contradiction", () => {
    const d = caseToDossier(planted);
    const [o1, o2] = d.framework.outcomes.map((o) => o.id);
    const s = scoreCoherenceCase(planted, d, {
      findings: [
        {
          kind: "contradiction",
          title: "x",
          explain: "x",
          quotes: [
            { outcomeId: o1!, text: "Klas 2B telt 28 studenten." },
            { outcomeId: o2!, text: "Klas 2B telt 32 studenten." },
          ],
        },
      ],
      dropped: 0,
    });
    expect(s).toMatchObject({ parse: true, found: 1, extra: 0, pass: true });
  });

  it("fails a miss, a dropped finding, and any finding on a consistent dossier", () => {
    const d = caseToDossier(planted);
    expect(scoreCoherenceCase(planted, d, null).pass).toBe(false);
    expect(scoreCoherenceCase(planted, d, { findings: [], dropped: 0 }).pass).toBe(false);
    const clean: CoherenceCase = { ...planted, mustFind: [], maxFindings: 0 };
    const [o1, o2] = d.framework.outcomes.map((o) => o.id);
    const one = {
      kind: "contradiction" as const,
      title: "x",
      explain: "x",
      quotes: [
        { outcomeId: o1!, text: "a b c" },
        { outcomeId: o2!, text: "a b c" },
      ],
    };
    expect(scoreCoherenceCase(clean, d, { findings: [one], dropped: 0 }).pass).toBe(false);
    expect(scoreCoherenceCase(clean, d, { findings: [], dropped: 1 }).pass).toBe(false);
    expect(scoreCoherenceCase(clean, d, { findings: [], dropped: 0 }).pass).toBe(true);
  });

  it("writes a report with the totals", () => {
    const md = coherenceReportMarkdown({
      date: "2026-12-01",
      model: "m",
      repeat: 1,
      rows: [
        { caseId: "a", parse: true, findings: 1, dropped: 0, found: 1, extra: 0, pass: true },
        { caseId: "b", parse: true, findings: 1, dropped: 0, found: 1, extra: 1, pass: false },
      ],
    });
    expect(md).toContain("portfolio-coherence@v2");
    expect(md).toContain("**1 van 2 geslaagd.**");
  });
});
