import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { signInAs, signedRequest } from "../helpers/session";

// "Mijn werk" (new design, piece 2): the loader gives each piece of work its kind and its
// day in the institution's time zone, and today's date, so the page can group and filter.

process.env.DATABASE_URL = "file::memory:";

let generations: typeof import("~/server/repositories/generations.server");
let projects: typeof import("~/routes/projects._index");

beforeAll(async () => {
  generations = await import("~/server/repositories/generations.server");
  projects = await import("~/routes/projects._index");
});

beforeEach(() => signInAs({ id: "lib-a", name: "A" }));

type Data = {
  today: string;
  timeZone: string;
  generations: { toolSlug: string; kind: string | null; day: string }[];
};

describe("/projects loader — Mijn werk", () => {
  it("gives each piece of work its kind and day, and today's date in the institution's zone", async () => {
    for (const toolSlug of ["test-items", "difficult-conversation", "gone-tool"])
      await generations.saveGeneration({
        userId: "lib-a",
        toolSlug,
        input: {},
        outputMarkdown: "# Werk",
        model: "test",
        outputLanguage: "nl",
      } as never);

    const data = (await projects.loader({
      request: signedRequest("http://localhost/projects"),
    } as never)) as Data;

    expect(data.timeZone).toBe("Europe/Amsterdam");
    expect(data.today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const kinds = Object.fromEntries(data.generations.map((g) => [g.toolSlug, g.kind]));
    expect(kinds).toEqual({
      "test-items": "tests",
      "difficult-conversation": "chats",
      "gone-tool": null,
    });
    for (const g of data.generations) expect(g.day).toBe(data.today);
  });
});
