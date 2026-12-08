import { useEffect, useState } from "react";
import { data, Form, redirect, useActionData, useFetcher } from "react-router";
import type { Route } from "./+types/vote";
import { Ballot, type CastStatus } from "~/components/vote/Ballot";
import { Button, Card, HelpText, Input, Label, PageTitle } from "~/components/ui";
import { roomsOfTenant } from "~/server/voteRooms.server";
import { clientIpHeader } from "~/server/env.server";
import { createAttemptLimiter } from "~/server/loginThrottle.server";
import { readVoteCode } from "~/lib/vote/code";
import { CastSchema } from "~/lib/vote/schema";
import { DEFAULT_LOCALE, getMessages, type Locale } from "~/lib/i18n";
import { useT } from "~/lib/i18n/useT";

/**
 * Live voting (BESLUIT-2026-12-08-1): the ballot a student opens by code or QR, without an
 * account. Nothing about the student is kept: no session, no cookie, no name; their browser
 * makes up a random id for this tab so a changed mind replaces the vote instead of adding one.
 */
export function meta({ matches }: Route.MetaArgs) {
  const root = matches.find((m) => m?.id === "root")?.loaderData as { locale?: Locale } | undefined;
  const m = getMessages(root?.locale ?? DEFAULT_LOCALE);
  return [{ title: `${m.vote.title} — ${m.appName}` }, { name: "robots", content: "noindex" }];
}

// Guessing codes: with the proxy's client IP (CLIENT_IP_HEADER) one address gets 100 unknown
// codes per 15 minutes, enough for a school behind one address that mistypes. Without that
// header there is no limit: a shared key would let one guesser lock out every class. The code
// space (32^6) keeps blind guessing pointless either way.
const WINDOW_MS = 15 * 60_000;
const guesses = createAttemptLimiter({
  maxFailures: 100,
  windowMs: WINDOW_MS,
  lockoutMs: WINDOW_MS,
});

function guessKeys(request: Request): string[] {
  const header = clientIpHeader();
  const ip = header ? request.headers.get(header)?.split(",")[0]?.trim() : undefined;
  return ip ? [`ip:${ip}`] : [];
}

const NO_STORE = { "Cache-Control": "no-store" };

/** The live ballot of `raw`, or null for an unknown code (counted as a guess). */
function ballotOf(request: Request, raw: string) {
  const keys = guessKeys(request);
  if (!guesses.check(keys).ok) return null;
  const code = readVoteCode(raw);
  const ballot = code ? roomsOfTenant().ballot(code) : null;
  if (!code || !ballot) {
    guesses.recordFailure(keys);
    return null;
  }
  return { code, ...ballot };
}

export async function loader({ request, params }: Route.LoaderArgs) {
  if (!params.code) return data({ state: "enter" as const }, { headers: NO_STORE });
  const ballot = ballotOf(request, params.code);
  if (!ballot) return data({ state: "unknown" as const }, { status: 404, headers: NO_STORE });
  return data({ state: "ballot" as const, ...ballot }, { headers: NO_STORE });
}

export async function action({ request, params }: Route.ActionArgs) {
  const form = await request.formData();
  if (!params.code) {
    const ballot = ballotOf(request, String(form.get("code") ?? ""));
    if (!ballot) return data({ error: "unknown" as const }, { status: 404 });
    throw redirect(`/vote/${ballot.code}`);
  }
  const code = readVoteCode(params.code);
  const vote = CastSchema.safeParse(Object.fromEntries(form));
  if (!code || !vote.success) return data({ result: "invalid" as const }, { status: 400 });
  const result = roomsOfTenant().cast(code, vote.data);
  return data({ result }, result === "invalid" ? { status: 400 } : undefined);
}

const VOTER_KEY = "limeonit:voter";

/** This tab's random voter id; a new one when storage is blocked. */
function voterId(): string {
  try {
    const kept = sessionStorage.getItem(VOTER_KEY);
    if (kept) return kept;
    const fresh = crypto.randomUUID();
    sessionStorage.setItem(VOTER_KEY, fresh);
    return fresh;
  } catch {
    return crypto.randomUUID();
  }
}

const POLL_MS = 2_000;

export default function Vote({ loaderData }: Route.ComponentProps) {
  const m = useT().vote;
  return (
    <main className="mx-auto flex min-h-full max-w-md flex-col px-4 py-10">
      <PageTitle>{m.heading}</PageTitle>
      <Card className="mt-6 p-6">
        {loaderData.state === "ballot" ? (
          <LiveBallot code={loaderData.code} initial={loaderData} />
        ) : (
          <EnterCode unknown={loaderData.state === "unknown"} />
        )}
      </Card>
    </main>
  );
}

function EnterCode({ unknown }: { unknown: boolean }) {
  const m = useT().vote;
  const sent = useActionData<typeof action>();
  const error = unknown || (sent !== undefined && "error" in sent);
  return (
    <Form method="post" action="/vote" className="grid gap-3">
      {error && (
        <p
          id="vote-error"
          role="alert"
          className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {m.unknown}
        </p>
      )}
      <p className="text-slate-700">{m.intro}</p>
      <div>
        <Label htmlFor="vote-code">{m.code}</Label>
        <Input
          id="vote-code"
          name="code"
          required
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={20}
          className="mt-1 text-xl tracking-widest uppercase"
          aria-describedby={error ? "vote-error vote-code-hint" : "vote-code-hint"}
        />
        <HelpText id="vote-code-hint">{m.codeHint}</HelpText>
      </div>
      <Button type="submit">{m.go}</Button>
    </Form>
  );
}

type Live = Extract<Route.ComponentProps["loaderData"], { state: "ballot" }>;

function LiveBallot({ code, initial }: { code: string; initial: Live }) {
  const poll = useFetcher<typeof loader>();
  const cast = useFetcher<typeof action>();
  const [mine, setMine] = useState<{ question: string; choice: string } | null>(null);

  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible" && poll.state === "idle")
        poll.load(`/vote/${code}`);
    }, POLL_MS);
    return () => clearInterval(id);
  }, [code, poll]);

  const now = poll.data ?? initial;
  if (now.state !== "ballot") return <EnterCode unknown />;
  const question = now.question;
  const chosen = mine && mine.question === question?.id ? mine.choice : null;
  const heard = cast.data && "result" in cast.data ? cast.data.result : null;
  const status: CastStatus | null =
    chosen === null || cast.state !== "idle"
      ? null
      : heard === "ok" || heard === "closed" || heard === "full"
        ? heard
        : "failed";

  return (
    <Ballot
      question={question}
      results={now.results}
      chosen={chosen}
      status={status}
      onChoose={(choice) => {
        if (!question) return;
        setMine({ question: question.id, choice });
        cast.submit(
          { question: question.id, voter: voterId(), choice },
          { method: "post", action: `/vote/${code}` },
        );
      }}
    />
  );
}
