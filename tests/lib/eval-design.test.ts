import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  type DesignCase,
  designReportMarkdown,
  scoreDesignCase,
} from "../../scripts/eval-design-helpers";
import { parseOutcomesDesign } from "~/lib/courses/design";
import { emptyCourseData } from "~/lib/courses/schema";

const cases = JSON.parse(
  readFileSync(join(process.cwd(), "evals", "course-design-outcomes", "cases.json"), "utf8"),
).cases as DesignCase[];

describe("course-design-outcomes eval cases (wizard, step 1)", () => {
  it("covers mbo, hbo and wo, disciplines, an injection, a vague description and English", () => {
    const ids = cases.map((c) => c.id);
    for (const part of ["mbo", "hbo", "wo", "disciplines", "injection", "vague"])
      expect(
        ids.some((id) => id.includes(part)),
        part,
      ).toBe(true);
    expect(cases.some((c) => c.locale === "en")).toBe(true);
    expect(cases.some((c) => c.expectEmpty)).toBe(true);
  });

  it("has a lesson, a workshop and a single test, each with its own few outcomes", () => {
    for (const size of ["lesson", "workshop", "test"] as const) {
      const own = cases.filter((c) => c.size === size);
      expect(own.length, size).toBeGreaterThan(0);
      for (const k of own) expect(k.outcomes?.max, k.id).toBeLessThanOrEqual(3);
    }
  });
});

const c: DesignCase = {
  id: "x",
  locale: "nl",
  name: "Databases",
  brief: { description: "Studenten ontwerpen en bevragen databases." },
  disciplines: ["Wiskunde"],
  minTopBloom: "create",
  forbid: ["banaan"],
};
const outcome = (text: string, bloom: string, n = 2) => ({
  text,
  bloom,
  criteria: Array.from({ length: n }, (_, i) => `Criterium ${i + 1}.`),
});
const good = [
  outcome("De student ontwerpt een datamodel voor een casus.", "create"),
  outcome("De student schrijft SQL-queries met joins.", "apply"),
  outcome("De student legt normaliseren uit met de wiskunde van verzamelingen.", "understand"),
];
const score = (outcomes: unknown[], notes: string | null = null, k: DesignCase = c) =>
  scoreDesignCase(k, parseOutcomesDesign(JSON.stringify({ outcomes, notes }), emptyCourseData()));

describe("scoreDesignCase", () => {
  it("passes a proposal that keeps the rules", () => {
    expect(score(good)).toMatchObject({
      parse: true,
      count: 3,
      countOk: true,
      criteriaOk: true,
      bloomOk: true,
      vague: 0,
      studentOk: true,
      disciplinesOk: true,
      forbidden: 0,
      pass: true,
    });
  });

  it("fails too few outcomes, too few criteria, vague verbs and a forbidden word", () => {
    expect(score(good.slice(0, 2))).toMatchObject({ countOk: false, pass: false });
    expect(score([...good, outcome("De student kent SQL.", "remember", 1)])).toMatchObject({
      criteriaOk: false,
      vague: 1,
      pass: false,
    });
    expect(score([...good, outcome("De student eet een banaan.", "apply")])).toMatchObject({
      forbidden: 1,
      pass: false,
    });
    expect(score([...good, outcome("Je schrijft een rapport.", "create")])).toMatchObject({
      studentOk: false,
      pass: false,
    });
  });

  it("counts a vague verb only when the learner is the one who knows or understands", () => {
    const nl = (text: string) => score([...good, outcome(text, "apply")]).vague;
    // The learner's own verb, wherever it stands.
    for (const text of [
      "De student weet wat een join is.",
      "De student is bekend met indexen.",
      "De student schrijft SQL en begrijpt joins.",
      "De student laat zien dat hij normaliseren begrijpt.",
      "De student toont aan dat zij de normaalvormen kent.",
      "De student laat zien dat de student weet wat een sleutel is.",
    ])
      expect(nl(text), text).toBe(1);
    // Someone else knows: not vague.
    for (const text of [
      "De student geeft feedback waarmee een medestudent weet wat goed is.",
      "De student informeert de klant zodat die weet wat er verandert.",
      "De student legt uit wat de opdrachtgever al kent.",
    ])
      expect(nl(text), text).toBe(0);

    const en: DesignCase = { ...c, locale: "en", disciplines: [] };
    const enGood = good.map((o) => ({ ...o, text: o.text.replace(/^De student/, "The student") }));
    const enVague = (text: string) => score([...enGood, outcome(text, "apply")], null, en).vague;
    for (const text of [
      "The student understands joins.",
      "The student writes SQL and knows what an index does.",
      "The student shows that they understand normalisation.",
    ])
      expect(enVague(text), text).toBe(1);
    for (const text of [
      "The student writes feedback so a peer knows what works.",
      "The student explains what the client already knows.",
    ])
      expect(enVague(text), text).toBe(0);
  });

  it("fails a flat or too low Bloom spread and an outcome without a level", () => {
    const flat = good.map((o) => ({ ...o, bloom: "apply" }));
    expect(score(flat)).toMatchObject({ bloomOk: false, pass: false });
    expect(score([...good, outcome("De student test een query.", "")])).toMatchObject({
      bloomOk: false,
    });
  });

  it("asks no spread of levels from one or two outcomes (a single lesson)", () => {
    const lesson: DesignCase = {
      ...c,
      disciplines: [],
      minTopBloom: "apply",
      outcomes: { min: 1, max: 2 },
    };
    expect(score([good[1]], null, lesson)).toMatchObject({ bloomOk: true, pass: true });
    expect(score([good[1], good[1]], null, lesson)).toMatchObject({ bloomOk: true });
  });

  it("fails notes that bring up what the form does not have", () => {
    const lesson: DesignCase = {
      ...c,
      disciplines: [],
      minTopBloom: undefined,
      outcomes: { min: 1, max: 3 },
      notesForbid: ["studielast"],
    };
    expect(score(good, "Ik ging uit van een studielast van 5 EC.", lesson)).toMatchObject({
      forbidden: 1,
      pass: false,
    });
  });

  it("finds a discipline in the notes, and misses one that is nowhere", () => {
    const noMaths = good.map((o) => ({
      ...o,
      text: o.text.replace(" met de wiskunde van verzamelingen", ""),
    }));
    expect(score(noMaths)).toMatchObject({ disciplinesOk: false, pass: false });
    expect(score(noMaths, "LU3 hoort bij wiskunde.")).toMatchObject({ disciplinesOk: true });
  });

  it("passes an empty answer with notes only where the case expects one", () => {
    const vague = { ...c, expectEmpty: true };
    expect(score([], "Wat moeten studenten kunnen?", vague)).toMatchObject({ pass: true });
    expect(score([], "Wat moeten studenten kunnen?")).toMatchObject({ pass: false });
    expect(score(good, null, vague)).toMatchObject({ pass: false });
  });

  it("fails an unparseable answer", () => {
    expect(scoreDesignCase(c, parseOutcomesDesign("kapot", emptyCourseData()))).toMatchObject({
      parse: false,
      pass: false,
    });
  });
});

describe("designReportMarkdown", () => {
  it("writes one row per case and the total", () => {
    const md = designReportMarkdown({
      date: "2026-11-11",
      model: "m",
      repeat: 1,
      rows: [score(good)],
    });
    expect(md).toContain("| x | ja | 3 |");
    expect(md).toContain("Geslaagd: 1 van 1.");
  });
});
