// Loaded first on purpose: when `choices` came in before `live`, the two imported each other and
// the lesson schema was built with its answer limits still undefined, so every statement with
// own answers failed to validate (CI, Dependabot PRs #462 and #463).
import "~/lib/vote/choices";

import { describe, expect, it } from "vitest";
import { LiveSchema } from "~/lib/lessonMode/live";
import { CHOICE_MAX, CHOICES_MAX } from "~/lib/vote/choices";

describe("own answers, whichever module loads first", () => {
  const live = (choices: string[]) => ({
    prompts: [{ id: 1, phase: 0, text: "Klopt dit?", choices }],
    shown: null,
    next: 2,
  });

  it("validates a statement with own answers", () => {
    expect(LiveSchema.safeParse(live(["Ja", "Nee"])).success).toBe(true);
  });

  it("still holds the limits on the answers", () => {
    expect(LiveSchema.safeParse(live(["x".repeat(CHOICE_MAX + 1), "Nee"])).success).toBe(false);
    const many = Array.from({ length: CHOICES_MAX + 1 }, (_, i) => `Antwoord ${i}`);
    expect(LiveSchema.safeParse(live(many)).success).toBe(false);
  });
});
