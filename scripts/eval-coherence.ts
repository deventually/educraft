/**
 * Red-thread eval (BDB/BKE step 7). Runs the REAL coherence prompt and the REAL code checks on
 * synthetic dossiers with planted contradictions and broken promises, consistent dossiers and
 * traps, and scores the result deterministically (no judge model).
 *
 *   npm run eval:coherence -- --model claude-code::claude-sonnet-5-5 --repeat 3 --parallel 6 --label <label>
 *   ANTHROPIC_API_KEY=… npm run eval:coherence -- --repeat 3 --label <label>
 *   npm run eval:coherence -- --dry-run                                         # no model
 *
 * The model is the app default (config/models.json) unless `--model` says otherwise. Never part
 * of CI.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { providerForModel } from "~/lib/ai/provider";
import { DEFAULT_MODEL } from "~/lib/ai/models";
import { getRuntimePrompt } from "~/lib/prompts";
import {
  buildCoherenceMessage,
  COHERENCE_PROMPT_ID,
  parseCoherenceAnswer,
} from "~/lib/portfolio/coherence";
import {
  type CoherenceCase,
  type CoherenceScore,
  caseToDossier,
  coherenceReportMarkdown,
  scoreCoherenceCase,
} from "./eval-coherence-helpers";

const EVALS_DIR = join(process.cwd(), "evals");
const REPORTS_DIR = join(EVALS_DIR, "reports");

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const repeat = Math.max(1, Number(arg("repeat") ?? 1));
  const parallel = Math.max(1, Number(arg("parallel") ?? 1));
  const model = arg("model") ?? DEFAULT_MODEL;
  const label = arg("label") ?? "portfolio-coherence";
  const cases = JSON.parse(
    readFileSync(join(EVALS_DIR, "portfolio-coherence", "cases.json"), "utf8"),
  ).cases as CoherenceCase[];

  const jobs = cases.flatMap((c) =>
    Array.from({ length: repeat }, (_, i) => ({ c, i, d: caseToDossier(c) })),
  );
  if (dryRun) {
    for (const { c, d, i } of jobs)
      if (i === 0) console.log(`${c.id}: ${buildCoherenceMessage(d).length} chars`);
    return;
  }
  const rows: CoherenceScore[] = new Array(jobs.length);
  let next = 0;
  async function worker() {
    while (next < jobs.length) {
      const n = next++;
      const { c, i, d } = jobs[n]!;
      const { text } = await providerForModel(model).generate({
        model,
        system: getRuntimePrompt(COHERENCE_PROMPT_ID, c.locale),
        messages: [{ role: "user", content: buildCoherenceMessage(d) }],
        temperature: 0,
        maxTokens: 2_500,
      });
      const score = scoreCoherenceCase(c, d, parseCoherenceAnswer(text, d));
      const id = repeat > 1 ? `${c.id}#${i + 1}` : c.id;
      rows[n] = { ...score, caseId: id };
      console.log(`${score.pass ? "✓" : "×"} ${id}`);
    }
  }
  await Promise.all(Array.from({ length: parallel }, worker));

  const date = new Date().toISOString().slice(0, 10);
  mkdirSync(REPORTS_DIR, { recursive: true });
  const file = join(REPORTS_DIR, `${date}-${label}.md`);
  writeFileSync(file, coherenceReportMarkdown({ date, model, repeat, rows }));
  console.log(`Report: ${file}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
