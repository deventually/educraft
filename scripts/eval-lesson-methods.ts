/**
 * Lesson-methods eval (the design routes, BESLUIT-2026-11-30-5). Runs the REAL prompt, the REAL
 * message builder and the REAL code checks on fictional lessons, and scores deterministically (no
 * judge model). Whether the build-up is good, a person reads in the saved answers (`rubric.md`).
 *
 *   ANTHROPIC_API_KEY=… npm run eval:lesson-methods                 # every case once
 *   ANTHROPIC_API_KEY=… npm run eval:lesson-methods -- --repeat 3   # final measurement
 *   npm run eval:lesson-methods -- --dry-run                        # build messages only
 *   … -- --prompt lesson-methods@v1                                 # the version before, to compare
 *
 * Costs well under €1 per run (BESLUIT-2026-11-04-18). Never part of CI.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DEFAULT_MODEL } from "~/lib/ai/models";
import { providerForModel } from "~/lib/ai/provider";
import {
  applyMethodsBrief,
  buildMethodsMessage,
  parseMethodsProposal,
} from "~/lib/courses/designMethods";
import { getRuntimePrompt } from "~/lib/prompts";
import {
  caseBrief,
  caseCourse,
  type MethodsCase,
  type MethodsScore,
  methodsReportMarkdown,
  scoreMethodsCase,
} from "./eval-lesson-methods-helpers";

const EVALS_DIR = join(process.cwd(), "evals");
const STEP = "lesson-methods";
const PROMPT_ID = `${STEP}@v2`;

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const repeat = Math.max(1, Number(arg("repeat") ?? 1));
  const model = arg("model") ?? DEFAULT_MODEL;
  const label = arg("label") ?? "";
  const only = arg("case");
  const promptId = arg("prompt") ?? PROMPT_ID;
  const cases = (
    JSON.parse(readFileSync(join(EVALS_DIR, STEP, "cases.json"), "utf8")).cases as MethodsCase[]
  ).filter((c) => !only || c.id === only);
  const date = new Date().toISOString().slice(0, 10);
  const outDir = join(EVALS_DIR, "output", date, STEP);
  mkdirSync(outDir, { recursive: true });
  const rows: MethodsScore[] = [];

  for (const c of cases) {
    // v1 does not know `<place>`: measured as it ran, without the place.
    const brief = caseBrief(c);
    if (promptId === `${STEP}@v1`) delete c.place;
    // As on the server: the lesson length typed goes into the schedule before the call.
    const data = applyMethodsBrief(caseCourse(c), brief);
    const context = c.context ?? "";
    const message = buildMethodsMessage({ name: c.name, data, brief, context, locale: c.locale });
    if (dryRun) {
      console.log(`--- ${c.id} (${message.length} chars)\n${message}\n`);
      continue;
    }
    for (let i = 0; i < repeat; i++) {
      // The app's own budget and temperature (app/server/courseDesign.server.ts).
      const { text } = await providerForModel(model).generate({
        model,
        system: getRuntimePrompt(promptId, c.locale),
        messages: [{ role: "user", content: message }],
        temperature: 0,
        maxTokens: 4_000,
      });
      const suffix = repeat > 1 ? `.run${i + 1}` : "";
      writeFileSync(join(outDir, `${c.id}${suffix}.md`), `${message}\n\n=== ANSWER ===\n\n${text}\n`);
      const score = scoreMethodsCase(c, parseMethodsProposal(text, { data, brief, context }));
      rows.push({ ...score, caseId: repeat > 1 ? `${c.id}#${i + 1}` : c.id });
      console.log(`${score.pass ? "✓" : "×"} ${c.id}${repeat > 1 ? `#${i + 1}` : ""}`);
    }
  }
  if (dryRun) return;

  const reports = join(EVALS_DIR, "reports");
  mkdirSync(reports, { recursive: true });
  const file = join(reports, `${date}${label}-${STEP}.md`);
  writeFileSync(file, methodsReportMarkdown({ date, model, repeat, rows }));
  console.log(`Report: ${file}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
