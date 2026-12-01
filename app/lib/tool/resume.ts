/**
 * Going on from "Mijn werk": a saved piece of work becomes what the tool workspace keeps for
 * Back and Forward (`./memory`), so the form, the result and a conversation come back as they
 * were. Pure: the server picks the rows (the caller's own) and the course link.
 */
import { parseChatTranscript } from "~/lib/chat/transcript";
import { type ToolKind, modeOf } from "~/lib/registry/modes";
import type { OutputLanguage, Tool } from "~/lib/registry/types";

/** A saved generation, as far as going on needs it. */
export interface ResumeRow {
  id: string;
  stageId: string | null;
  model: string;
  inputJson: string;
  contextProfileId: string | null;
  outputLanguage: string;
  outputMarkdown: string;
  createdAt: Date;
}

type ResumeTool = Pick<Tool, "mode" | "chat" | "stages" | "inputs">;

/** The anonymiseerpoort's codes and the names they stand for, kept with student work. */
type Names = Record<string, string>;

/** Steps of one run are made within this time of each other. */
const SAME_RUN_MS = 6 * 60 * 60 * 1000;

const language = (raw: string): OutputLanguage => (raw === "en" ? "en" : "nl");

/** The saved form values the tool still has a field for, in a shape a field can hold. */
function formValues(tool: ResumeTool, inputJson: string) {
  let parsed: unknown;
  try {
    parsed = JSON.parse(inputJson);
  } catch {
    return {};
  }
  if (!parsed || typeof parsed !== "object") return {};
  const names = new Set(tool.inputs.map((f) => f.name));
  const out: Record<string, string | number | boolean | string[]> = {};
  for (const [name, value] of Object.entries(parsed)) {
    if (!names.has(name)) continue;
    const isText = Array.isArray(value) && value.every((v) => typeof v === "string");
    if (isText || ["string", "number", "boolean"].includes(typeof value)) out[name] = value;
  }
  return out;
}

/** The form as it was sent. A course link stays with the saved work itself. */
function sandbox(tool: ResumeTool, row: ResumeRow) {
  return {
    values: formValues(tool, row.inputJson),
    contextProfileId: row.contextProfileId ?? "",
    courseId: "",
    itemId: "",
  };
}

/** For each step, the row of the same run (same input) closest in time to the chosen one. */
function sameRun(tool: ResumeTool, [chosen, ...others]: ResumeRow[]) {
  const picked = new Map<string, ResumeRow>();
  if (chosen?.stageId) picked.set(chosen.stageId, chosen);
  const gap = (r: ResumeRow) =>
    Math.abs(r.createdAt.getTime() - (chosen?.createdAt.getTime() ?? 0));
  for (const r of others) {
    if (!r.stageId || r.inputJson !== chosen?.inputJson || gap(r) > SAME_RUN_MS) continue;
    const current = picked.get(r.stageId);
    if (r.stageId !== chosen.stageId && (!current || gap(r) < gap(current)))
      picked.set(r.stageId, r);
  }
  return tool.stages.flatMap((s) => {
    const r = picked.get(s.id);
    return r ? [[s.id, r] as const] : [];
  });
}

const BUILDERS: Record<
  ToolKind,
  (tool: ResumeTool, rows: ResumeRow[], names?: Names | null) => unknown
> = {
  // Kept names come back as the code table: the result reads with names, while the form keeps
  // the coded text, so nothing a name was replaced in can go to the AI again.
  oneShot: (tool, [row], names) =>
    row && {
      sandbox: sandbox(tool, row),
      output: row.outputMarkdown,
      generationId: row.id,
      outputLanguage: language(row.outputLanguage),
      model: row.model,
      codes: names ?? null,
      sentRedacted: {},
    },
  multiStage: (tool, rows) => {
    const [row] = rows;
    if (!row) return null;
    const steps = sameRun(tool, rows);
    return {
      sandbox: sandbox(tool, row),
      outputs: Object.fromEntries(steps.map(([id, r]) => [id, r.outputMarkdown])),
      savedIds: Object.fromEntries(steps.map(([id, r]) => [id, r.id])),
      lastGenerationId: steps.at(-1)?.[1].id ?? null,
      outputLanguage: language(row.outputLanguage),
      model: row.model,
    };
  },
  // The chat goes on under a new id: the next turn saves a new version, the old one stays.
  chat: (tool, [row]) =>
    row && {
      sandbox: sandbox(tool, row),
      submitted: true,
      outputLanguage: language(row.outputLanguage),
      model: row.model,
      chat: {
        sessionId: crypto.randomUUID(),
        savedId: null,
        turns: parseChatTranscript(row.outputMarkdown, language(row.outputLanguage)).map(
          (turn, i) => ({ ...turn, id: `resumed-${i}` }),
        ),
      },
    },
};

/**
 * What the tool's workspace starts with, built from the chosen row (first) and the caller's
 * other rows of the same tool (for the other steps of a multi-step run). The workspace checks
 * it against its own schema, so a shape it does not know is simply not restored.
 */
export function resumeMemory(tool: ResumeTool, rows: ResumeRow[], names?: Names | null): unknown {
  return BUILDERS[modeOf(tool).kind](tool, rows, names) ?? null;
}
