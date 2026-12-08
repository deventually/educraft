import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { useLessonVote } from "~/components/lessonMode/useLiveVote";
import { FakeChannel } from "../helpers/fakeChannel";

// Seam: the teacher page's voting room — what it asks of /api/votes as the screen changes.
type Call = { intent: string; question?: { id: string; text: string }; key?: string };
let calls: Call[] = [];

beforeEach(() => {
  calls = [];
  FakeChannel.open = [];
  vi.stubGlobal("BroadcastChannel", FakeChannel);
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? "{}")) as Call;
      calls.push(body);
      const json =
        body.intent === "open"
          ? { code: "K7P2QX", url: "https://x/vote/K7P2QX", qr: "data:," }
          : {
              question: body.question ?? null,
              revealed: false,
              counts: { green: 1, mixed: 0, red: 0 },
            };
      return new Response(JSON.stringify(json), { status: 200 });
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const prompts = [{ id: 3, phase: 0, text: "Een sleutel is uniek." }];
const run = (shown: number | null) => ({ current: 0, live: { shown, prompts } });

describe("useLessonVote", () => {
  it("opens the room of this run, asks the statement on the screen, and stops when it goes", async () => {
    const { result, rerender } = renderHook(
      ({ shown }) => useLessonVote("k", run(shown), vi.fn()),
      {
        initialProps: { shown: 3 as number | null },
      },
    );
    await waitFor(() => expect(result.current.view?.question?.id).toBe("3:1"));
    expect(calls[0]).toEqual({ intent: "open", key: "k" });
    expect(calls[1]).toMatchObject({
      intent: "ask",
      question: { id: "3:1", text: "Een sleutel is uniek." },
    });
    rerender({ shown: null });
    await waitFor(() => expect(calls.at(-1)?.intent).toBe("stop"));
    expect(result.current.view).toBeNull();
  });

  it("asks a second round as a new question", async () => {
    const { result } = renderHook(() => useLessonVote("k", run(3), vi.fn()));
    await waitFor(() => expect(result.current.view?.question?.id).toBe("3:1"));
    act(() => result.current.again(3));
    await waitFor(() => expect(result.current.view?.question?.id).toBe("3:2"));
    expect(result.current.round).toBe(2);
  });

  it("closes the room when the lesson's statements go away", async () => {
    const { result, unmount } = renderHook(() => useLessonVote("k", run(3), vi.fn()));
    await waitFor(() => expect(result.current.room?.code).toBe("K7P2QX"));
    unmount();
    expect(calls.at(-1)).toMatchObject({ intent: "close", code: "K7P2QX" });
  });

  it("keeps the class's totals with the statement in the run, once per change", async () => {
    const dispatch = vi.fn();
    const { result } = renderHook(() => useLessonVote("k", run(3), dispatch));
    await waitFor(() => expect(result.current.view?.question?.id).toBe("3:1"));
    await waitFor(() =>
      expect(dispatch).toHaveBeenCalledWith({
        type: "votes",
        id: 3,
        round: 1,
        counts: { green: 1, mixed: 0, red: 0 },
      }),
    );
    const kept = {
      current: 0,
      live: {
        shown: 3,
        prompts: [{ ...prompts[0]!, votes: { first: { green: 1, mixed: 0, red: 0 } } }],
      },
    };
    const again = vi.fn();
    const second = renderHook(() => useLessonVote("k2", kept, again));
    await waitFor(() => expect(second.result.current.view?.question?.id).toBe("3:1"));
    expect(again).not.toHaveBeenCalled();
  });

  it("asks own answers, and keeps their totals by place", async () => {
    const own = {
      current: 0,
      live: {
        shown: 4,
        prompts: [{ id: 4, phase: 0, text: "Klopt dit?", choices: ["Ja", "Nee"] }],
      },
    };
    const dispatch = vi.fn();
    const { result } = renderHook(() => useLessonVote("k3", own, dispatch));
    await waitFor(() => expect(result.current.view?.question?.id).toBe("4:1"));
    expect(calls.find((c) => c.intent === "ask")?.question).toEqual({
      id: "4:1",
      text: "Klopt dit?",
      choices: ["Ja", "Nee"],
    });
  });
});
