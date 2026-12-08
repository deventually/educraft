import { beforeAll, describe, expect, it } from "vitest";
import { flatRoutes } from "../helpers/routes";

// Seam: the public ballot route — a student without an account reaches the statement by
// its code and votes. Nothing about the student is kept.
let route: typeof import("~/routes/vote");
let rooms: ReturnType<typeof import("~/server/voteRooms.server").roomsOfTenant>;
const VOTER = "6b3f0c1e-1d2a-4c5b-8e9f-0a1b2c3d4e5f";

beforeAll(async () => {
  route = await import("~/routes/vote");
  rooms = (await import("~/server/voteRooms.server")).roomsOfTenant();
});

type Loaded = { data: Record<string, unknown>; init?: ResponseInit | null };
const unwrap = (r: unknown): Loaded => {
  const d = r as { type?: string; data: Record<string, unknown>; init?: ResponseInit | null };
  return d?.type === "DataWithResponseInit" ? { data: d.data, init: d.init } : { data: r as never };
};

const load = async (code?: string) =>
  unwrap(
    await route.loader({
      request: new Request(`http://localhost/vote${code ? `/${code}` : ""}`),
      params: code ? { code } : {},
      context: {},
    } as never),
  );

const send = async (code: string | undefined, fields: Record<string, string>) =>
  Promise.resolve(
    route.action({
      request: new Request(`http://localhost/vote${code ? `/${code}` : ""}`, {
        method: "POST",
        body: new URLSearchParams(fields),
      }),
      params: code ? { code } : {},
      context: {},
    } as never),
  ).catch((r: unknown) => r);

const asked = () => {
  const { code } = rooms.open("vote-route-teacher", `k${Math.random()}`);
  rooms.ask("vote-route-teacher", code, { id: "2:1", text: "Water kookt bij 100 graden." });
  return code;
};

describe("/vote", () => {
  it("is a page outside the app shell, with or without a code", () => {
    for (const path of ["/vote", "/vote/:code"]) {
      expect(flatRoutes()).toContainEqual({ path, file: "routes/vote.tsx", inShell: false });
    }
  });

  it("asks for a code when there is none", async () => {
    expect((await load()).data).toEqual({ state: "enter" });
  });

  it("shows the statement asked now, without the totals", async () => {
    const code = asked();
    rooms.cast(code, { question: "2:1", voter: VOTER, choice: "green" });
    expect((await load(code.toLowerCase())).data).toEqual({
      state: "ballot",
      code,
      question: { id: "2:1", text: "Water kookt bij 100 graden." },
      results: null,
    });
  });

  it("says a code is unknown, also a malformed one", async () => {
    const unknown = await load("ZZZZZZ");
    expect(unknown.data).toEqual({ state: "unknown" });
    expect(unknown.init?.status).toBe(404);
    expect((await load("<b>")).data).toEqual({ state: "unknown" });
  });

  it("goes from a typed code to its ballot", async () => {
    const code = asked();
    const res = (await send(undefined, {
      code: ` ${code.slice(0, 3)}-${code.slice(3)} `,
    })) as Response;
    expect(res.headers.get("Location")).toBe(`/vote/${code}`);
    expect(unwrap(await send(undefined, { code: "ZZZZZZ" })).data).toEqual({ error: "unknown" });
  });

  it("counts a vote for the statement asked now", async () => {
    const code = asked();
    const res = unwrap(await send(code, { question: "2:1", voter: VOTER, choice: "red" }));
    expect(res.data).toEqual({ result: "ok" });
    expect(rooms.view("vote-route-teacher", code)?.counts.red).toBe(1);
  });

  it("tells a late vote that voting closed, and refuses a malformed one", async () => {
    const code = asked();
    expect(unwrap(await send(code, { question: "1:1", voter: VOTER, choice: "red" })).data).toEqual(
      { result: "closed" },
    );
    const bad = unwrap(await send(code, { question: "2:1", voter: "me", choice: "red" }));
    expect(bad.init?.status).toBe(400);
    const colour = unwrap(await send(code, { question: "2:1", voter: VOTER, choice: "blue" }));
    expect(colour.init?.status).toBe(400);
  });
});
