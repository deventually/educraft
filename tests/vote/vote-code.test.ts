import { describe, expect, it } from "vitest";
import { newVoteCode, readVoteCode, VOTE_CODE_LENGTH } from "~/lib/vote/code";

// Seam: the short code a student types or scans to reach the ballot.
describe("vote codes", () => {
  it("are short, upper case and free of look-alike characters", () => {
    for (let i = 0; i < 200; i++) {
      const code = newVoteCode();
      expect(code).toHaveLength(VOTE_CODE_LENGTH);
      expect(code).toMatch(/^[A-Z2-9]+$/);
      expect(code).not.toMatch(/[01IO]/);
    }
  });

  it("reads what a student types: spaces, dashes and lower case", () => {
    expect(readVoteCode(" ab3-k9x ")).toBe("AB3K9X");
  });

  it("refuses anything that cannot be a code", () => {
    expect(readVoteCode("AB3K9")).toBeNull();
    expect(readVoteCode("AB3K9XY")).toBeNull();
    expect(readVoteCode("AB3K0X")).toBeNull();
    expect(readVoteCode("<script>")).toBeNull();
  });
});
