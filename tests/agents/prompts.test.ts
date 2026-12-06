import { describe, expect, it } from "vitest";
import { AGENTS, getAgent } from "~/lib/agents/registry";
import { PROMPTS, getRuntimePrompt } from "~/lib/prompts";

describe("hat prompts (P21.2)", () => {
  for (const agent of AGENTS) {
    describe(agent.id, () => {
      it("is registered with a book-free source note", () => {
        expect(PROMPTS[agent.promptId]).toBeDefined();
        expect(PROMPTS[agent.promptId]!.verbatim.length).toBeGreaterThan(50);
      });

      for (const locale of ["nl", "en"] as const) {
        it(`${locale}: names every input tag and the JSON contract`, () => {
          const p = getRuntimePrompt(agent.promptId, locale);
          for (const tag of [
            "<design",
            "<outcomes>",
            "<activities>",
            "<assessments>",
            "<checks>",
            "<rejected>",
          ])
            expect(p, tag).toContain(tag);
          for (const key of ['"findings"', '"severity"', '"target"', '"message"', '"suggestion"'])
            expect(p, key).toContain(key);
        });

        it(`${locale}: has no placeholders (the course travels in the message)`, () => {
          expect(getRuntimePrompt(agent.promptId, locale)).not.toMatch(/\{\{/);
        });
      }
    });
  }

  it("the two hats look at different things", () => {
    const a = getRuntimePrompt("agent-assessment@v1", "nl");
    const d = getRuntimePrompt("agent-design@v1", "nl");
    expect(a).toContain("Toetsdeskundige");
    expect(d).toContain("Ontwerper");
    expect(a).not.toBe(d);
  });
});

describe("AI resilience reviewer", () => {
  for (const locale of ["nl", "en"] as const) {
    it(`${locale}: reads supervision, stays off the other reviewers' ground, and invents no AI tools`, () => {
      const p = getRuntimePrompt("agent-ai-resilience@v1", locale);
      for (const word of locale === "nl"
        ? ["onder toezicht", "zonder toezicht", "Toetsdeskundige", "Ontwerper"]
        : ["supervised", "unsupervised", "Assessment expert", "Designer"])
        expect(p, word).toContain(word);
    });
  }
});

describe("professional practice reviewer", () => {
  for (const locale of ["nl", "en"] as const) {
    it(`${locale}: reads the pack's professional activities and level, and stays off the other reviewers' ground`, () => {
      const p = getRuntimePrompt("agent-professional-practice@v1", locale);
      for (const word of locale === "nl"
        ? ["beroepsactiviteiten", "beheersingsniveau", "Toetsdeskundige", "Ontwerper"]
        : ["professional activities", "proficiency level", "Assessment expert", "Designer"])
        expect(p, word).toContain(word);
    });
  }
});

describe("professional practice reviewer v2 (every sector)", () => {
  it("v1 and v2 stay registered for earlier reviews", () => {
    expect(PROMPTS["agent-professional-practice@v1"]).toBeDefined();
    expect(PROMPTS["agent-professional-practice@v2"]).toBeDefined();
  });

  for (const locale of ["nl", "en"] as const) {
    it(`${locale}: speaks for mbo, hbo and wo, and reads werkprocessen and Dublin tags`, () => {
      const p = getRuntimePrompt("agent-professional-practice@v2", locale);
      for (const word of locale === "nl"
        ? [
            "mbo, hbo of wo",
            "werkprocessen",
            "Toepassen van kennis en inzicht",
            "beheersingsniveau",
            "Toetsdeskundige",
            "Ontwerper",
          ]
        : [
            "mbo, hbo or wo",
            "werkprocessen",
            "Toepassen van kennis en inzicht",
            "proficiency level",
            "Assessment expert",
            "Designer",
          ])
        expect(p, word).toContain(word);
      expect(p).not.toMatch(/hoger beroepsonderwijs|professional higher education/);
    });
  }
});

describe("student reviewer", () => {
  it("runs v3; v1 and v2 stay registered for earlier reviews", () => {
    expect(getAgent("student")?.promptId).toBe("agent-student@v3");
    expect(PROMPTS["agent-student@v1"]).toBeDefined();
    expect(PROMPTS["agent-student@v2"]).toBeDefined();
  });

  for (const locale of ["nl", "en"] as const) {
    it(`${locale}: v2 warns only for a real clash, not for a lesson in a deadline week`, () => {
      const p = getRuntimePrompt("agent-student@v2", locale);
      for (const word of locale === "nl"
        ? ["twee of meer summatieve", "Eén week ertussen is genoeg", "geen botsing"]
        : ["two or more summative", "One week in between is enough", "not a clash"])
        expect(p, word).toContain(word);
    });

    it(`${locale}: reads the course week by week, and stays off the other reviewers' ground`, () => {
      const p = getRuntimePrompt("agent-student@v2", locale);
      for (const word of locale === "nl"
        ? ["per week", "feedback", "deadline", "Toetsdeskundige", "Ontwerper"]
        : ["week by week", "feedback", "deadline", "Assessment expert", "Designer"])
        expect(p, word).toContain(word);
    });
  }
});

describe("inclusion reviewer", () => {
  for (const locale of ["nl", "en"] as const) {
    it(`${locale}: looks at variety in how students learn and show, and stays off the other reviewers' ground`, () => {
      const p = getRuntimePrompt("agent-inclusion@v1", locale);
      for (const word of locale === "nl"
        ? ["meer dan één manier", "toetsvorm", "Toetsdeskundige", "Ontwerper"]
        : ["more than one way", "assessment form", "Assessment expert", "Designer"])
        expect(p, word).toContain(word);
    });
  }
});

describe("linked work (P21.7)", () => {
  it("every hat that watches generations names the linked-work tag; v1 stays registered", () => {
    for (const agent of AGENTS.filter((a) => a.watches.includes("generation")))
      for (const locale of ["nl", "en"] as const)
        expect(getRuntimePrompt(agent.promptId, locale), `${agent.id} ${locale}`).toContain(
          "<linkedWork>",
        );
    expect(PROMPTS["agent-assessment@v1"]).toBeDefined();
    expect(PROMPTS["agent-assessment@v2"]).toBeDefined();
  });
});

describe("every reviewer per form (ontwerpen per vorm)", () => {
  // The versions that read `<design form="…">`; the earlier ones stay for earlier reviews.
  const RUNS = {
    "assessment-expert": ["agent-assessment@v3", "agent-assessment@v2"],
    designer: ["agent-design@v2", "agent-design@v1"],
    "ai-resilience": ["agent-ai-resilience@v2", "agent-ai-resilience@v1"],
    "professional-practice": ["agent-professional-practice@v3", "agent-professional-practice@v2"],
    student: ["agent-student@v3", "agent-student@v2"],
    inclusion: ["agent-inclusion@v2", "agent-inclusion@v1"],
  } as const;

  it("runs a version that knows the forms; the earlier one stays registered", () => {
    expect(Object.keys(RUNS)).toEqual(AGENTS.map((a) => a.id));
    for (const [id, [now, before]] of Object.entries(RUNS)) {
      expect(getAgent(id)?.promptId, id).toBe(now);
      expect(PROMPTS[before], before).toBeDefined();
    }
  });

  for (const agent of AGENTS)
    for (const locale of ["nl", "en"] as const)
      it(`${agent.id} ${locale}: names the four forms and what each form does not have`, () => {
        const p = getRuntimePrompt(agent.promptId, locale);
        for (const form of ['form="course"', 'form="workshop"', 'form="lesson"', 'form="test"'])
          expect(p, form).toContain(form);
        const words =
          locale === "nl"
            ? ["## Vorm van het ontwerp", "losse les", "losse toets", "workshop", "Vraag nooit"]
            : [
                "## The form of the design",
                "single lesson",
                "single test",
                "workshop",
                "Never ask",
              ];
        for (const word of words) expect(p, word).toContain(word);
        // The fallback for empty input no longer says "course" for every form.
        expect(p).not.toMatch(/beoordeling van een cursus|review of a course/i);
      });
});
