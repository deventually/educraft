import { beforeAll, describe, expect, it } from "vitest";
import { signInAs, signedRequest } from "../helpers/session";

process.env.DATABASE_URL = "file::memory:";

let users: typeof import("~/server/repositories/users.server");
let frame: typeof import("~/routes/adminFrame");

beforeAll(async () => {
  users = await import("~/server/repositories/users.server");
  frame = await import("~/routes/adminFrame");
});

let n = 0;
async function signIn(role: "teacher" | "admin") {
  n++;
  const u = await users.createUser({
    name: `F ${n}`,
    email: `f${n}@school.nl`,
    passwordHash: "scrypt:a:b",
    role,
  });
  await signInAs({ id: u.id });
}

const load = () =>
  frame.loader({
    request: signedRequest("http://localhost/teams"),
    params: {},
    context: {},
  } as never) as Promise<Awaited<ReturnType<typeof frame.loader>>>;

describe("the frame around Teams and AI use", () => {
  it("gives an admin the menu's data: owner or not, and the health for the status line", async () => {
    await signIn("admin");
    const data = await load();
    expect(data.admin?.health.version).toMatch(/\d+\.\d+/);
    expect(typeof data.admin?.isOwner).toBe("boolean");
  });

  it("gives a teacher nothing extra", async () => {
    await signIn("teacher");
    expect((await load()).admin).toBeNull();
  });
});
