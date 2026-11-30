import { describe, expect, it } from "vitest";
import { readDone } from "~/lib/portfolio/coachRead";
import { getMessages } from "~/lib/i18n";

const nl = getMessages("nl").portfolioWorksheet.read;

describe("readDone — what the toast says after the coach read the chapter", () => {
  it("points to the criteria for content and to the text for language", () => {
    expect(readDone({}, true, nl)).toBe(nl.done);
  });

  it("says only the language was read before the framework is confirmed", () => {
    expect(readDone({ missed: "content" }, false, nl)).toBe(nl.doneLanguage);
  });

  it("says which half failed on a confirmed framework", () => {
    expect(readDone({ missed: "content" }, true, nl)).toBe(nl.missedContent);
    expect(readDone({ missed: "language" }, true, nl)).toBe(nl.missedLanguage);
  });

  it("has a message for every case in both languages", () => {
    const en = getMessages("en").portfolioWorksheet.read;
    for (const m of [nl, en])
      for (const key of ["done", "doneLanguage", "missedContent", "missedLanguage"] as const)
        expect(m[key].length).toBeGreaterThan(10);
  });
});
