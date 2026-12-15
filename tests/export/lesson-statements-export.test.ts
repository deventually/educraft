import JSZip from "jszip";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { signInAs, signedRequest } from "../helpers/session";
import type { CourseData } from "~/lib/courses/types";

// Seam: a lesson plan kept at a course lesson can take the lesson's statements into its
// PowerPoint, when the teacher ticks it (`?statements=1`); a slide per statement.
process.env.DATABASE_URL = "file::memory:";

let generations: typeof import("~/server/repositories/generations.server");
let courses: typeof import("~/server/repositories/courses.server");
let preview: typeof import("~/routes/work.$generationId.export");
let download: typeof import("~/routes/work.$generationId.export.$format");

const data: CourseData = {
  outcomes: [],
  assessments: [],
  activities: [
    {
      id: "l1",
      title: "Normaliseren",
      kind: "lesson",
      outcomeIds: [],
      methods: [
        {
          methodId: "lecture",
          minutes: 20,
          prompts: [
            { text: "Een sleutel is altijd uniek.", words: { green: "Klopt" } },
            { text: "Welke vorm?", choices: ["1NF", "2NF"] },
          ],
        },
      ],
    },
  ],
};

const plan =
  "## Leerdoel en succescriterium\n\nDe student normaliseert.\n\n## Lesverloop\n\n### Uitleg (20 min)\n\n- Voordoen\n\n## Terugkomen in volgende lessen\n\n- Week 3";

beforeAll(async () => {
  generations = await import("~/server/repositories/generations.server");
  courses = await import("~/server/repositories/courses.server");
  preview = await import("~/routes/work.$generationId.export");
  download = await import("~/routes/work.$generationId.export.$format");
  await signInAs({ id: "st-b" });
  await signInAs({ id: "st-a" });
});
beforeEach(() => signInAs({ id: "st-a" }));

const save = () =>
  generations.saveGeneration({
    userId: "st-a",
    toolSlug: "lesson-plan",
    stageId: "lesson",
    model: "test",
    input: {},
    outputLanguage: "nl",
    outputMarkdown: plan,
  });
const get = (path: string) =>
  signedRequest(`http://localhost${path}`, { headers: { Cookie: "lang=nl" } });
const loadPreview = (id: string) =>
  preview.loader({ request: get(`/work/${id}/export`), params: { generationId: id } } as never);
const loadFile = (id: string, query = "") =>
  download.loader({
    request: get(`/work/${id}/export/pptx${query}`),
    params: { generationId: id, format: "pptx" },
  } as never) as Promise<Response>;

async function slidesText(res: Response): Promise<string> {
  const zip = await JSZip.loadAsync(new Uint8Array(await res.arrayBuffer()));
  const files = Object.keys(zip.files).filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f));
  return (await Promise.all(files.map((f) => zip.file(f)?.async("string")))).join("\n");
}

describe("a lesson's statements in the lesson plan's PowerPoint", () => {
  it("are offered for a plan kept at the lesson, with their answers in words", async () => {
    const course = await courses.createCourse("st-a", { name: "Databases", data });
    const g = await save();
    await courses.linkGeneration("st-a", course.id, g.id, "l1");
    const { statements } = await loadPreview(g.id);
    expect(statements).toEqual([
      {
        text: "Een sleutel is altijd uniek.",
        answers: ["Groen: Klopt", "Oranje: Twijfel", "Rood: Oneens, ik snap het niet"],
        notes: "Werkvorm: Klassikale uitleg / minicollege",
      },
      {
        text: "Welke vorm?",
        answers: ["A. 1NF", "B. 2NF"],
        notes: "Werkvorm: Klassikale uitleg / minicollege",
      },
    ]);
  });

  it("go into the file only when the teacher adds them", async () => {
    const course = await courses.createCourse("st-a", { name: "Databases", data });
    const g = await save();
    await courses.linkGeneration("st-a", course.id, g.id, "l1");
    expect(await slidesText(await loadFile(g.id))).not.toContain("Een sleutel is altijd uniek.");
    const withThem = await slidesText(await loadFile(g.id, "?statements=1"));
    expect(withThem).toContain("Een sleutel is altijd uniek.");
    expect(withThem).toContain("A. 1NF");
  });

  it("are none for a plan that is not kept at a lesson", async () => {
    const course = await courses.createCourse("st-a", { name: "Databases", data });
    const g = await save();
    expect((await loadPreview(g.id)).statements).toEqual([]);
    await courses.linkGeneration("st-a", course.id, g.id);
    expect((await loadPreview(g.id)).statements).toEqual([]);
  });
});
