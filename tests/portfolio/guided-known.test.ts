import { describe, expect, it } from "vitest";
import { guidedView } from "~/lib/portfolio/guided";
import { C1, C2, LU, sampleDossier } from "./fixtures";

/**
 * Telling in the worksheet (BDB step 2): the coach does not ask what LimeOnIt already knows
 * from the evidence, and the page says so. `known` names that evidence per section.
 */
describe("guidedView: what LimeOnIt already knows", () => {
  it("names the evidence linked to a section's criteria", () => {
    const d = sampleDossier();
    const outcome = d.framework.outcomes[0]!;
    const view = guidedView(d, outcome);
    expect(view.find((s) => s.id === C1)?.known).toEqual(["Feedback werkplekbegeleider"]);
    expect(view.find((s) => s.id === C2)?.known).toEqual([]);
  });

  it("leaves out evidence still to come, and names each item once", () => {
    const d = sampleDossier();
    d.evidence.push(
      { id: "e2", title: "Lesopzet", kind: "lesson-plan", text: "Doel.", criterionIds: [C1, C2] },
      { id: "e3", title: "Opname", kind: "other", text: "", criterionIds: [C1] },
    );
    const outcome = {
      ...d.framework.outcomes[0]!,
      outline: [{ id: "s1", title: "Alles", criterionIds: [C1, C2] }],
    };
    d.framework.outcomes = [outcome];
    expect(guidedView(d, outcome)[0]?.known).toEqual(["Feedback werkplekbegeleider", "Lesopzet"]);
    expect(LU).toBe(outcome.id);
  });
});
