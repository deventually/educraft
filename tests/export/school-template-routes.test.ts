import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { signInAs, signedRequest } from "../helpers/session";
import { flatRoutes } from "../helpers/routes";

// Isolated in-memory SQLite before any server module loads.
process.env.DATABASE_URL = "file::memory:";

/**
 * The school's own PowerPoint template: the admin uploads it once, and every teacher of the
 * institution can choose it when exporting slides. Only an admin sets or removes it.
 */
let route: typeof import("~/routes/admin.slide-template");
let repo: typeof import("~/server/repositories/slideTemplates.server");
const school = readFileSync("tests/fixtures/template-school.pptx");

beforeAll(async () => {
  route = await import("~/routes/admin.slide-template");
  repo = await import("~/server/repositories/slideTemplates.server");
});

function form(intent: string, file?: { name: string; bytes: Uint8Array | Buffer }) {
  const fd = new FormData();
  fd.set("intent", intent);
  if (file) fd.set("file", new File([new Uint8Array(file.bytes)], file.name));
  return fd;
}
const send = (body: FormData) =>
  route.action({
    request: signedRequest("http://localhost/admin/slide-template", { method: "POST", body }),
    params: {},
  } as never) as Promise<Record<string, unknown>>;

describe("the school's PowerPoint template", () => {
  it("has its own upload route", () => {
    expect(flatRoutes().map((r) => r.path)).toContain("/admin/slide-template");
  });

  it("is refused to a teacher, before the file is read", async () => {
    await signInAs({ id: "st-teacher" });
    await expect(
      send(form("upload", { name: "Huisstijl.pptx", bytes: school })),
    ).rejects.toMatchObject({
      status: 403,
    });
    expect(await repo.listTemplatesForUser("st-teacher")).toEqual([]);
  });

  it("is checked at the boundary like any other template", async () => {
    await signInAs({ id: "st-admin", role: "admin" });
    expect(await send(form("upload", { name: "notities.txt", bytes: school }))).toEqual({
      error: "wrongType",
    });
  });

  it("is set by an admin and then offered to every teacher, after their own and their team's", async () => {
    await signInAs({ id: "st-admin", role: "admin" });
    expect(await send(form("upload", { name: "Huisstijl.pptx", bytes: school }))).toEqual({
      ok: "saved",
      name: "Huisstijl.pptx",
    });
    await signInAs({ id: "st-other" });
    await repo.saveOwnTemplate("st-other", "Eigen.pptx", school);
    const list = await repo.listTemplatesForUser("st-other");
    expect(list.map((t) => [t.name, t.scope])).toEqual([
      ["Eigen.pptx", "own"],
      ["Huisstijl.pptx", "school"],
    ]);
    const schoolId = list.find((t) => t.scope === "school")?.id ?? "";
    expect(await repo.getTemplateFile("st-teacher", schoolId)).not.toBeNull();
  });

  it("shows the admin the current one on the organisation page", async () => {
    await signInAs({ id: "st-admin", role: "admin" });
    const page = await import("~/routes/admin.organisation");
    const data = (await page.loader({
      request: signedRequest("http://localhost/admin/organisation"),
      params: {},
    } as never)) as { slideTemplate: { name: string } | null };
    expect(data.slideTemplate).toEqual(expect.objectContaining({ name: "Huisstijl.pptx" }));
  });

  it("is removed by an admin, for everyone", async () => {
    await signInAs({ id: "st-admin", role: "admin" });
    expect(await send(form("delete"))).toEqual({ ok: "deleted" });
    expect((await repo.listTemplatesForUser("st-teacher")).map((t) => t.scope)).toEqual([]);
  });
});
