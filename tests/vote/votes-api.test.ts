import { beforeAll, describe, expect, it } from "vitest";
import { signIn, withCookie } from "../helpers/session";
import { flatRoutes } from "../helpers/routes";

// Seam: the teacher's resource route — opening a room, asking a statement and reading the
// totals, behind the real auth guard.
let route: typeof import("~/routes/api.votes");
const cookies: Record<string, string> = {};

beforeAll(async () => {
  route = await import("~/routes/api.votes");
  cookies.a = await signIn({ id: "votes-a" });
  cookies.b = await signIn({ id: "votes-b" });
});

const post = async (who: string, body: unknown) => {
  const res = await route.action({
    request: withCookie(
      new Request("http://localhost/api/votes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
      cookies[who] ?? "",
    ),
    params: {},
    context: {},
  } as never);
  return res as Response;
};

const read = async (who: string, code: string) =>
  (await route.loader({
    request: withCookie(new Request(`http://localhost/api/votes?code=${code}`), cookies[who] ?? ""),
    params: {},
    context: {},
  } as never)) as Response;

describe("/api/votes", () => {
  it("is a resource route without the app shell", () => {
    expect(flatRoutes()).toContainEqual({
      path: "/api/votes",
      file: "routes/api.votes.tsx",
      inShell: false,
    });
  });

  it("opens a room, asks a statement and reads the totals", async () => {
    const opened = await post("a", { intent: "open", key: "c1:l1" });
    expect(opened.status).toBe(200);
    const { code, url, qr } = (await opened.json()) as { code: string; url: string; qr: string };
    expect(code).toMatch(/^[A-Z2-9]{6}$/);
    // The QR leads straight to the ballot; the picture is an SVG the page shows as an image.
    expect(url).toBe(`http://localhost:5173/vote/${code}`);
    expect(qr).toMatch(/^data:image\/svg\+xml;base64,/);

    const asked = await post("a", {
      intent: "ask",
      code,
      question: { id: "1:1", text: "Een sleutel is uniek." },
    });
    expect(await asked.json()).toMatchObject({ question: { id: "1:1" }, revealed: false });

    await post("a", { intent: "reveal", code, on: true });
    const view = await (await read("a", code)).json();
    expect(view).toEqual({
      code,
      question: { id: "1:1", text: "Een sleutel is uniek." },
      revealed: true,
      counts: { green: 0, mixed: 0, red: 0 },
    });
  });

  it("gives another teacher's room as not found", async () => {
    const { code } = (await (await post("a", { intent: "open", key: "c1:l2" })).json()) as {
      code: string;
    };
    expect((await read("b", code)).status).toBe(404);
    expect((await post("b", { intent: "stop", code })).status).toBe(404);
  });

  it("asks a statement with own answers", async () => {
    const { code } = (await (await post("a", { intent: "open", key: "c1:l9" })).json()) as {
      code: string;
    };
    const asked = await post("a", {
      intent: "ask",
      code,
      question: { id: "2:1", text: "Klopt dit?", choices: ["Ja", "Nee"] },
    });
    expect(await asked.json()).toMatchObject({ counts: { "0": 0, "1": 0 } });
    const one = await post("a", {
      intent: "ask",
      code,
      question: { id: "2:2", text: "Klopt dit?", choices: ["Ja"] },
    });
    expect(one.status).toBe(400);
  });

  it("asks a statement with own words with the colours", async () => {
    const { code } = (await (await post("a", { intent: "open", key: "c1:l8" })).json()) as {
      code: string;
    };
    const words = { green: "Klopt", red: "Klopt niet" };

    const asked = await post("a", {
      intent: "ask",
      code,
      question: { id: "3:1", text: "3NF?", words },
    });
    expect(await asked.json()).toMatchObject({
      question: { words },
      counts: { green: 0, mixed: 0, red: 0 },
    });
  });

  it("refuses a malformed body", async () => {
    expect((await post("a", { intent: "ask", code: "AAAAAA" })).status).toBe(400);
    expect((await post("a", { intent: "open", key: "x".repeat(201) })).status).toBe(400);
    expect(
      (await post("a", { intent: "ask", code: "AAAAAA", question: { id: "1", text: "" } })).status,
    ).toBe(400);
  });

  it("sends a visitor without a session to the login", async () => {
    const res = await Promise.resolve(post("nobody", { intent: "open", key: "k" })).catch(
      (r: unknown) => r,
    );
    expect((res as Response).headers.get("Location")).toBe("/login");
  });
});
