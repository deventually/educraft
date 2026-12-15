/**
 * The run of one lesson in the teacher's browser: the clock ticks while it runs, the run is kept
 * in this browser (so a reload keeps the lesson), and the presenter screen hears only
 * `screenOf`, over a channel between windows of the same browser. Nothing goes to the server.
 */
import { useCallback, useEffect, useReducer, useRef } from "react";
import {
  type LessonRun,
  type RunAction,
  parseRun,
  runReducer,
  type ScreenState,
  screenOf,
} from "~/lib/lessonMode/run";

/** The key of a lesson in this browser, and the name of its channel. */
export const runKey = (courseId: string, lessonId: string, label?: string | null) =>
  `limeonit:lesson:${courseId}:${lessonId}${label ? `:${encodeURIComponent(label)}` : ""}`;

/** A message on the channel: the teacher page sends the state, a new screen says hello. */
export type ScreenMessage = { type: "state"; state: ScreenState } | { type: "hello" };

export function openChannel(name: string): BroadcastChannel | null {
  return typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(name);
}

type Action = RunAction | { type: "restore"; run: LessonRun };
const reducer = (r: LessonRun, a: Action): LessonRun =>
  a.type === "restore" ? a.run : runReducer(r, a);

function read(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function write(key: string, run: LessonRun | null) {
  try {
    if (run) localStorage.setItem(key, JSON.stringify(run));
    else localStorage.removeItem(key);
  } catch {
    // A private window or blocked storage: the lesson still runs, it is just not kept.
  }
}

export function useLessonRun(key: string, fresh: () => LessonRun) {
  const [run, dispatch] = useReducer(reducer, undefined, fresh);
  const loaded = useRef(false);
  const start = useRef(fresh);
  start.current = fresh;

  // Take back a saved run after the first render, so server and browser render the same. It
  // comes back paused: the teacher decides when the clock goes on.
  useEffect(() => {
    const saved = parseRun(read(key), start.current());
    if (saved) dispatch({ type: "restore", run: { ...saved, running: false } });
    loaded.current = true;
  }, [key]);

  // A lesson that has not started is not kept; `clear` takes a kept one away.
  useEffect(() => {
    if (loaded.current && run.stage !== "ready") write(key, run);
  }, [key, run]);

  useEffect(() => {
    if (!run.running) return;
    let last = Date.now();
    const id = setInterval(() => {
      const seconds = Math.floor((Date.now() - last) / 1000);
      if (seconds < 1) return;
      last += seconds * 1000;
      dispatch({ type: "tick", seconds });
    }, 250);
    return () => clearInterval(id);
  }, [run.running]);

  const screen = screenOf(run);
  const latest = useRef(screen);
  latest.current = screen;
  const channel = useRef<BroadcastChannel | null>(null);
  useEffect(() => {
    const c = openChannel(key);
    channel.current = c;
    if (!c) return;
    c.onmessage = (e: MessageEvent<ScreenMessage>) => {
      if (e.data?.type === "hello") c.postMessage({ type: "state", state: latest.current });
    };
    return () => {
      c.close();
      channel.current = null;
    };
  }, [key]);
  const { current, left, running, blank, done, prompt, clock } = screen;
  const choices = screen.choices?.join("\n") ?? null;
  const words = screen.words ? JSON.stringify(screen.words) : null;
  useEffect(() => {
    channel.current?.postMessage({
      type: "state",
      state: {
        current,
        left,
        running,
        blank,
        done,
        prompt,
        clock,
        choices: choices === null ? null : choices.split("\n"),
        words: words === null ? null : (JSON.parse(words) as ScreenState["words"]),
      },
    } satisfies ScreenMessage);
  }, [current, left, running, blank, done, prompt, clock, choices, words]);

  const clear = useCallback(() => {
    write(key, null);
    dispatch({ type: "restore", run: start.current() });
  }, [key]);

  return { run, dispatch: dispatch as (a: RunAction) => void, clear };
}
