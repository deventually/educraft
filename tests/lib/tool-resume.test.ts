import { describe, expect, it } from "vitest";
import { getToolBySlugOrThrow } from "~/lib/registry";
import { buildChatTranscript } from "~/lib/chat/transcript";
import { resumeMemory, type ResumeRow } from "~/lib/tool/resume";
import { ChatMemorySchema, GeneratorMemorySchema, StagesMemorySchema } from "~/lib/tool/memory";

// Going on from "Mijn werk": a saved piece of work becomes what the tool workspace would have
// kept for Back and Forward, so the form, the result and a conversation come back as they were.

const at = (min: number) => new Date(Date.UTC(2026, 11, 1, 10, min));
const row = (over: Partial<ResumeRow>): ResumeRow => ({
  id: "g1",
  stageId: null,
  model: "claude-sonnet-5-5",
  inputJson: "{}",
  contextProfileId: null,
  outputLanguage: "nl",
  outputMarkdown: "# Les",
  createdAt: at(0),
  ...over,
});

describe("resumeMemory — student work with its kept names", () => {
  const tool = getToolBySlugOrThrow("stage-assessment");

  it("brings the names back for the result, and keeps the form coded for the AI", () => {
    const memory = GeneratorMemorySchema.parse(
      resumeMemory(
        tool,
        [
          row({
            inputJson: JSON.stringify({
              document: "Verslag van [STUDENT-1].",
              documentType: "essay",
            }),
            outputMarkdown: "[STUDENT-1] schrijft helder.",
          }),
        ],
        { "STUDENT-1": "Jan Jansen" },
      ),
    );
    expect(memory.sandbox.values.document).toBe("Verslag van [STUDENT-1].");
    expect(memory.codes).toEqual({ "STUDENT-1": "Jan Jansen" });
  });

  it("keeps the codes when no names were kept", () => {
    const memory = GeneratorMemorySchema.parse(
      resumeMemory(tool, [row({ inputJson: JSON.stringify({ document: "Van [STUDENT-1]." }) })]),
    );
    expect(memory.sandbox.values.document).toBe("Van [STUDENT-1].");
    expect(memory.codes).toBeNull();
  });
});

describe("resumeMemory — one generation", () => {
  const tool = getToolBySlugOrThrow("lesson-plan");

  it("brings back the form, the result, its language and model", () => {
    const memory = GeneratorMemorySchema.parse(
      resumeMemory(tool, [
        row({
          inputJson: JSON.stringify({ learningGoal: "SQL-joins", duration: 90, unknown: "x" }),
          contextProfileId: "p1",
          outputLanguage: "en",
        }),
      ]),
    );
    expect(memory.sandbox.values).toEqual({ learningGoal: "SQL-joins", duration: 90 });
    expect(memory.sandbox.contextProfileId).toBe("p1");
    expect(memory).toMatchObject({
      output: "# Les",
      generationId: "g1",
      outputLanguage: "en",
      model: "claude-sonnet-5-5",
    });
  });

  it("starts with an empty form when the saved input cannot be read", () => {
    const memory = GeneratorMemorySchema.parse(resumeMemory(tool, [row({ inputJson: "{oops" })]));
    expect(memory.sandbox.values).toEqual({});
  });
});

describe("resumeMemory — steps", () => {
  const tool = getToolBySlugOrThrow("test-items");
  const input = JSON.stringify({ learningOutcomes: "LU1" });

  it("brings back every step of the same run, and the last one as the latest", () => {
    const memory = StagesMemorySchema.parse(
      resumeMemory(tool, [
        row({
          id: "s2",
          stageId: "items",
          inputJson: input,
          outputMarkdown: "Vragen",
          createdAt: at(5),
        }),
        row({
          id: "s1",
          stageId: "blueprint",
          inputJson: input,
          outputMarkdown: "Matrijs",
          createdAt: at(1),
        }),
        // An older run with the same input does not mix in.
        row({
          id: "old",
          stageId: "blueprint",
          inputJson: input,
          outputMarkdown: "Oud",
          createdAt: at(-600),
        }),
      ]),
    );
    expect(memory.outputs).toEqual({ blueprint: "Matrijs", items: "Vragen" });
    expect(memory.savedIds).toEqual({ blueprint: "s1", items: "s2" });
    expect(memory.lastGenerationId).toBe("s2");
    expect(memory.sandbox.values).toEqual({ learningOutcomes: "LU1" });
  });
});

describe("resumeMemory — conversation", () => {
  const tool = getToolBySlugOrThrow("difficult-conversation");

  it("brings back the conversation, which goes on as a new version of it", () => {
    const transcript = buildChatTranscript(
      [
        { role: "user", content: "Ik moet slecht nieuws brengen." },
        { role: "assistant", content: "Hoe begin je?" },
      ],
      "nl",
    );
    const memory = ChatMemorySchema.parse(
      resumeMemory(tool, [row({ id: "chat-session-1", outputMarkdown: transcript })]),
    );
    expect(memory.submitted).toBe(true);
    // A fresh session: the next turn saves a new version, the old one stays as it was.
    expect(memory.chat.sessionId).not.toBe("chat-session-1");
    expect(memory.chat.sessionId.length).toBeGreaterThanOrEqual(8);
    expect(memory.chat.savedId).toBeNull();
    expect(memory.chat.turns.map((t) => [t.role, t.content])).toEqual([
      ["user", "Ik moet slecht nieuws brengen."],
      ["assistant", "Hoe begin je?"],
    ]);
  });
});
