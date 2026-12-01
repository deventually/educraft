import { beforeAll, describe, expect, it } from "vitest";

// The originals of student work a teacher keeps to go on with later (BESLUIT-2026-12-01-2):
// sealed, only the teacher's own, with the piece of work (all its versions), and gone with
// the work, the track it belongs to, and the account.

process.env.DATABASE_URL = "file::memory:";

let docs: typeof import("~/server/repositories/workDocuments.server");
let generations: typeof import("~/server/repositories/generations.server");
let tracks: typeof import("~/server/repositories/tracks.server");
let users: typeof import("~/server/repositories/users.server");
let db: typeof import("~/server/db.server");
let schema: typeof import("~/server/schema.server");

beforeAll(async () => {
  docs = await import("~/server/repositories/workDocuments.server");
  generations = await import("~/server/repositories/generations.server");
  tracks = await import("~/server/repositories/tracks.server");
  users = await import("~/server/repositories/users.server");
  db = await import("~/server/db.server");
  schema = await import("~/server/schema.server");
});

const save = (userId: string, continues?: string) =>
  generations.saveGeneration({
    userId,
    toolSlug: "stage-assessment",
    input: {},
    outputMarkdown: "# Beoordeling",
    model: "test",
    outputLanguage: "nl",
    continues,
  });

const report = (text = "Stageverslag van Jan Jansen") => ({
  field: "document",
  name: "verslag.pdf",
  type: "application/pdf",
  bytes: new TextEncoder().encode(text),
});

describe("kept student work", () => {
  it("keeps the originals and the names sealed, for every version of the work", async () => {
    const first = await save("docs-a");
    expect(
      await docs.keepWorkDocuments("docs-a", first.id, {
        files: [report()],
        codes: { "[Student 1]": "Jan Jansen" },
      }),
    ).toBe(true);
    const second = await save("docs-a", first.id);
    const kept = await docs.workDocumentsFor("docs-a", second.id);
    expect(kept?.files).toEqual([
      expect.objectContaining({ field: "document", name: "verslag.pdf", type: "application/pdf" }),
    ]);
    expect(kept?.codes).toEqual({ "[Student 1]": "Jan Jansen" });
    const file = await docs.openWorkDocument("docs-a", kept!.files[0]!.id);
    expect(new TextDecoder().decode(file!.bytes)).toBe("Stageverslag van Jan Jansen");

    // Nothing readable in the database itself.
    const raw = db.getDb().select().from(schema.workDocuments).all();
    expect(raw.some((r) => Buffer.from(r.sealed).includes(Buffer.from("Jan Jansen")))).toBe(false);
  });

  it("replaces the originals when the teacher uploads new ones", async () => {
    const first = await save("docs-r");
    await docs.keepWorkDocuments("docs-r", first.id, { files: [report("oud")] });
    const second = await save("docs-r", first.id);
    await docs.keepWorkDocuments("docs-r", second.id, { files: [report("nieuw")] });
    const kept = await docs.workDocumentsFor("docs-r", first.id);
    expect(kept?.files).toHaveLength(1);
    const file = await docs.openWorkDocument("docs-r", kept!.files[0]!.id);
    expect(new TextDecoder().decode(file!.bytes)).toBe("nieuw");
  });

  it("is only the owner's: no keeping on, listing or opening someone else's work", async () => {
    const mine = await save("docs-b");
    await docs.keepWorkDocuments("docs-b", mine.id, { files: [report()] });
    const [file] = (await docs.workDocumentsFor("docs-b", mine.id))!.files;
    expect(await docs.keepWorkDocuments("docs-c", mine.id, { files: [report()] })).toBe(false);
    expect(await docs.workDocumentsFor("docs-c", mine.id)).toBeNull();
    expect(await docs.openWorkDocument("docs-c", file!.id)).toBeNull();
  });

  it("goes when the last version of the work goes", async () => {
    const first = await save("docs-d");
    const second = await save("docs-d", first.id);
    await docs.keepWorkDocuments("docs-d", first.id, { files: [report()] });
    await generations.deleteGeneration("docs-d", second.id);
    await docs.forgetDocumentsOfGoneWork("docs-d", first.id);
    expect((await docs.workDocumentsFor("docs-d", first.id))?.files).toHaveLength(1);
    await generations.deleteGeneration("docs-d", first.id);
    await docs.forgetDocumentsOfGoneWork("docs-d", first.id);
    expect(
      db
        .getDb()
        .select()
        .from(schema.workDocuments)
        .all()
        .filter((r) => r.userId === "docs-d"),
    ).toEqual([]);
  });

  it("goes with the track it belongs to, and only on the caller's own open track", async () => {
    const track = (await tracks.createTrack("docs-e", { code: "S-1", kind: "internship" }))!;
    const work = await save("docs-e");
    expect(
      await docs.keepWorkDocuments("docs-f", work.id, { files: [report()], trackId: track.id }),
    ).toBe(false);
    await docs.keepWorkDocuments("docs-e", work.id, { files: [report()], trackId: "not-mine" });
    expect(
      db
        .getDb()
        .select()
        .from(schema.workDocuments)
        .all()
        .find((r) => r.userId === "docs-e")?.trackId,
    ).toBeNull();
    await docs.keepWorkDocuments("docs-e", work.id, { files: [report()], trackId: track.id });
    await tracks.deleteTrack("docs-e", track.id);
    expect((await docs.workDocumentsFor("docs-e", work.id))?.files).toEqual([]);
  });

  it("stays with its track when names are kept again without it", async () => {
    const track = (await tracks.createTrack("docs-i", { code: "S-3", kind: "internship" }))!;
    const work = await save("docs-i");
    await docs.keepWorkDocuments("docs-i", work.id, {
      files: [report()],
      codes: { "STUDENT-1": "Jan" },
      trackId: track.id,
    });
    const next = await save("docs-i", work.id);
    await docs.keepWorkDocuments("docs-i", next.id, { codes: { "STUDENT-1": "Jan" } });
    await tracks.deleteTrack("docs-i", track.id);
    expect(await docs.workDocumentsFor("docs-i", work.id)).toEqual({ files: [], codes: null });
  });

  it("joins the track when the teacher keeps the result in it later", async () => {
    const track = (await tracks.createTrack("docs-j", { code: "S-4", kind: "internship" }))!;
    const work = await save("docs-j");
    await docs.keepWorkDocuments("docs-j", work.id, { files: [report()] });
    await docs.linkWorkDocumentsToTrack("docs-j", work.id, track.id);
    await tracks.deleteTrack("docs-j", track.id);
    expect((await docs.workDocumentsFor("docs-j", work.id))?.files).toEqual([]);
  });

  it("goes when a closed track's retention has passed", async () => {
    const track = (await tracks.createTrack("docs-g", { code: "S-2", kind: "internship" }))!;
    const work = await save("docs-g");
    await docs.keepWorkDocuments("docs-g", work.id, { files: [report()], trackId: track.id });
    await tracks.closeTrack("docs-g", track.id, new Date("2026-01-01"));
    await tracks.purgeExpiredTracks(new Date("2030-01-01"));
    expect((await docs.workDocumentsFor("docs-g", work.id))?.files).toEqual([]);
  });

  it("goes a year after it was kept, when it belongs to no track (BESLUIT-2026-12-01-3)", async () => {
    const retention = await import("~/server/trackRetention.server");
    const loose = await save("docs-k");
    await docs.keepWorkDocuments("docs-k", loose.id, { files: [report()] });
    const track = (await tracks.createTrack("docs-k", { code: "S-5", kind: "internship" }))!;
    const inTrack = await save("docs-k");
    await docs.keepWorkDocuments("docs-k", inTrack.id, { files: [report()], trackId: track.id });
    const day = 24 * 60 * 60 * 1000;
    await retention.retainTracks(new Date(Date.now() + 360 * day));
    expect((await docs.workDocumentsFor("docs-k", loose.id))?.files).toHaveLength(1);
    await retention.retainTracks(new Date(Date.now() + 367 * day));
    expect((await docs.workDocumentsFor("docs-k", loose.id))?.files).toEqual([]);
    // Work in an open track stays as long as the track does.
    expect((await docs.workDocumentsFor("docs-k", inTrack.id))?.files).toHaveLength(1);
  });

  it("goes with the account", async () => {
    const work = await save("docs-h");
    await docs.keepWorkDocuments("docs-h", work.id, { files: [report()] });
    await users.deleteUserCascade("docs-h");
    expect(
      db
        .getDb()
        .select()
        .from(schema.workDocuments)
        .all()
        .filter((r) => r.userId === "docs-h"),
    ).toEqual([]);
  });
});
