import { useState } from "react";
import { FormResultLayout } from "~/components/FormResultLayout";
import { Sparkles, Square, AlertTriangle, Lock, RotateCcw } from "lucide-react";
import type { Tool, OutputLanguage, ToolStage } from "~/lib/registry/types";
import type { ContextProfile } from "~/lib/context/types";
import { DynamicForm, missingRequired } from "./DynamicForm";
import { useSandbox, type SandboxCourse } from "~/lib/hooks/useSandbox";
import { useStreamAborts } from "~/lib/hooks/useStreamAborts";
import { useContinuedEntry, useEntryMemory } from "~/lib/hooks/useEntryMemory";
import { StagesMemorySchema } from "~/lib/tool/memory";
import { CoursePicker } from "./CoursePicker";
import { ResultActions, type ResultContext } from "./ResultActions";
import { ToolControls, type PickerModel } from "./ToolControls";
import { initialPickerModel, pickableModels } from "~/lib/ai/models";
import { ResultPanel } from "./ResultPanel";
import { AiNotice } from "./AiNotice";
import { Badge, Button } from "./ui";
import { streamPost } from "~/lib/streamClient";
import { useT, useLocale } from "~/lib/i18n/useT";
import { loc } from "~/lib/i18n/localized";
import { privacyFields, usePrivacy } from "~/lib/hooks/usePrivacy";
import type { PrivacyPage } from "~/lib/privacy/live";
import { restoreNames, type CodeTable } from "~/lib/privacy/redact";
import { PrivacyAskCard, PrivacyPreview } from "./privacy/PrivacyPreview";
// i18n: all visible strings resolved via useT()/loc() (locale-aware).

interface Props {
  tool: Tool;
  profiles: ContextProfile[];
  defaultProfileId: string;
  localModels?: PickerModel[];
  catalogModels?: PickerModel[];
  /** The teacher's courses (P20.4/P27.1), for the course picker and its prefill. */
  courses?: (SandboxCourse & { name: string })[];
  /** The course to start on (P27.1, `?course=`). */
  initialCourseId?: string;
  /** The course item to link the result to (P27.4, `?item=`). */
  initialItemId?: string;
  /** Next steps and places to keep the result (P27.1). */
  resultContext?: ResultContext;
  /** This history entry: Back and Forward bring its form and finished steps back. */
  memoryKey?: string;
  /** The names the anonymiseerpoort knows and the teacher's never-list (PR 3). */
  privacy?: PrivacyPage;
}

interface StageState {
  output: string;
  streaming: boolean;
  error: string | null;
}

export function StageStepper({
  tool,
  profiles,
  defaultProfileId,
  localModels,
  catalogModels,
  courses,
  initialCourseId,
  initialItemId,
  resultContext,
  memoryKey,
  privacy: privacyPage,
}: Props) {
  const t = useT();
  const locale = useLocale();
  // Shared sandbox (see useSandbox). Cognitive Architect has no profile-backed
  // fields, so `selectProfile` here is just the context selector; the hook keeps
  // the door open for prefill without special-casing the multi-stage surface.
  const sandbox = useSandbox({
    inputs: tool.inputs,
    profiles,
    defaultProfileId,
    courses,
    initialCourseId,
    initialItemId,
    initialTrack: resultContext?.forTrack,
  });
  const { values, setValue, contextProfileId, selectProfile, courseId, selectCourse, itemId } =
    sandbox;
  // The live preview (anonymiseerpoort PR 3); the teacher's names come back in each step.
  const privacy = usePrivacy(privacyPage);
  const liveFields = privacyFields(tool.inputs, values, locale);
  const [codes, setCodes] = useState<CodeTable>({});
  const [outputLanguage, setOutputLanguage] = useState<OutputLanguage>(tool.defaultOutputLanguage);
  // Pre-select an OFFERED model, not blindly the tool default: a teacher
  // whose set holds only a local model must not start on the frontier default.
  const [model, setModel] = useState(() =>
    initialPickerModel(pickableModels(localModels ?? [], false, catalogModels), tool.defaultModel),
  );
  const [stages, setStages] = useState<Record<string, StageState>>({});
  const [formError, setFormError] = useState<string | null>(null);
  // The work saved by the latest finished stage (P27.1): what "keep" and "next" act on.
  const [lastGenerationId, setLastGenerationId] = useState<string | null>(null);
  // P30.1: the saved result of each step, so the export holds all of them in one file.
  const [savedIds, setSavedIds] = useState<Record<string, string>>({});
  const streams = useStreamAborts(Object.values(stages).some((s) => s.streaming));
  // Only finished steps are kept: a step that was still streaming comes back empty.
  const finished = Object.fromEntries(
    Object.entries(stages).flatMap(([id, st]) =>
      st.output && !st.streaming ? [[id, st.output]] : [],
    ),
  );
  // Going on from "Mijn werk": a new result is the next version of that piece of work.
  const continued = useContinuedEntry();
  useEntryMemory(
    memoryKey,
    StagesMemorySchema,
    {
      sandbox: sandbox.memory,
      outputs: finished,
      lastGenerationId,
      savedIds,
      outputLanguage,
      model,
    },
    (m) => {
      sandbox.restore(m.sandbox);
      setStages(
        Object.fromEntries(
          Object.entries(m.outputs).map(([id, output]) => [
            id,
            { output, streaming: false, error: null },
          ]),
        ),
      );
      setLastGenerationId(m.lastGenerationId);
      setSavedIds(m.savedIds);
      setOutputLanguage(m.outputLanguage);
      setModel(m.model);
    },
  );

  const outputs = (): Record<string, string> =>
    Object.fromEntries(
      Object.entries(stages)
        .filter(([, s]) => s.output)
        .map(([id, s]) => [id, s.output]),
    );

  function depsReady(stage: ToolStage): boolean {
    return (stage.consumes ?? []).every((d) => Boolean(stages[d.fromStageId]?.output));
  }

  function setStage(id: string, patch: Partial<StageState>) {
    setStages((prev) => {
      const existing: StageState = prev[id] ?? { output: "", streaming: false, error: null };
      return { ...prev, [id]: { ...existing, ...patch } };
    });
  }

  async function runStage(stage: ToolStage) {
    const isEntry = !stage.consumes?.length;
    if (isEntry) {
      const missing = missingRequired(tool.inputs, values);
      if (missing.length) {
        setFormError(`${t.tool.required}: ${missing.map((f) => loc(f.label, locale)).join(", ")}`);
        return;
      }
      setFormError(null);
    }
    setStage(stage.id, { output: "", streaming: true, error: null });
    const signal = streams.start(stage.id);
    // Earlier steps go along as they came back: with the codes, names the gate knows approved.
    const prior = Object.entries(outputs());
    const prepared = privacy.prepare({
      fields: liveFields,
      others: prior.map(([, text]) => text),
    });
    setCodes((prev) => ({ ...prev, ...prepared.codes }));
    await streamPost(
      "/api/stream",
      {
        slug: tool.slug,
        stageId: stage.id,
        values: { ...values, ...prepared.values },
        contextProfileId,
        outputLanguage,
        model,
        priorOutputs: Object.fromEntries(prior.map(([id], i) => [id, prepared.others[i] ?? ""])),
        courseId: courseId || undefined,
        itemId: (courseId && itemId) || undefined,
        privacy: prepared.approval,
        entryId: continued,
      },
      {
        onPrivacy: (items) => {
          setStage(stage.id, { streaming: false });
          privacy.askFirst(items, () => void runStage(stage));
        },
        onToken: (text) =>
          setStages((prev) => {
            const existing: StageState = prev[stage.id] ?? {
              output: "",
              streaming: true,
              error: null,
            };
            return {
              ...prev,
              [stage.id]: { ...existing, output: existing.output + text },
            };
          }),
        onDone: (meta) => {
          setStage(stage.id, { streaming: false });
          const savedId = meta?.generationId;
          if (savedId) {
            setLastGenerationId(savedId);
            setSavedIds((prev) => ({ ...prev, [stage.id]: savedId }));
          }
        },
        onError: (err) =>
          setStage(stage.id, { streaming: false, error: err.message ?? t.error.unknown }),
      },
      signal,
    );
  }

  function stop(id: string) {
    streams.abort(id);
    setStage(id, { streaming: false });
  }

  // Once a step has a result the form can fold away; a missing field keeps it open.
  const canFold = Object.values(stages).some((st) => st.output) && !formError;

  return (
    <FormResultLayout
      canFold={canFold}
      formWidth="narrow"
      form={
        <>
          {/* First, because choosing a course fills the learning outcomes below it. */}
          <CoursePicker courses={courses ?? []} value={courseId} onChange={selectCourse} />
          <ToolControls
            usesContextProfile={tool.usesContextProfile}
            profiles={profiles}
            contextProfileId={contextProfileId}
            onProfile={selectProfile}
            outputLanguage={outputLanguage}
            onLanguage={setOutputLanguage}
            model={model}
            onModel={setModel}
            localModels={localModels}
            catalogModels={catalogModels}
          />
          <DynamicForm fields={tool.inputs} values={values} onChange={setValue} />
          <PrivacyPreview
            privacy={privacy}
            fields={liveFields}
            studentWork={tool.inputs.some((f) => f.redact)}
          />
          {formError && (
            <p className="flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              {formError}
            </p>
          )}
        </>
      }
    >
      <div className="min-w-0 space-y-4">
        {privacy.ask && (
          <PrivacyAskCard
            items={privacy.ask.items}
            onAnswer={privacy.answer}
            onCancel={privacy.cancelAsk}
          />
        )}
        {tool.stages.map((stage) => {
          const st = stages[stage.id];
          const ready = depsReady(stage);
          const hasOutput = Boolean(st?.output);
          return (
            <div key={stage.id} className="rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-slate-800">{loc(stage.name, locale)}</h3>
                    {stage.optional && <Badge>{t.tool.optionalStage}</Badge>}
                  </div>
                  {stage.description && (
                    <p className="mt-0.5 text-xs text-slate-500">
                      {loc(stage.description, locale)}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {st?.streaming ? (
                    <Button size="sm" variant="secondary" onClick={() => stop(stage.id)}>
                      <Square className="size-4" /> {t.tool.stop}
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant={hasOutput ? "secondary" : "primary"}
                      onClick={() => runStage(stage)}
                      disabled={!ready}
                      title={ready ? undefined : t.tool.stageLocked}
                    >
                      {!ready ? (
                        <Lock className="size-4" />
                      ) : hasOutput ? (
                        <RotateCcw className="size-4" />
                      ) : (
                        <Sparkles className="size-4" />
                      )}
                      {hasOutput ? t.tool.regenerate : t.tool.runStage}
                    </Button>
                  )}
                </div>
              </div>
              {(hasOutput || st?.streaming) && (
                <div className="p-3">
                  <ResultPanel
                    markdown={restoreNames(st?.output ?? "", codes)}
                    title={loc(stage.name, locale)}
                    streaming={st?.streaming}
                    lang={outputLanguage}
                  />
                </div>
              )}
              {st?.error && (
                <p className="mx-4 mb-3 flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                  {st.error}
                </p>
              )}
            </div>
          );
        })}
        {resultContext &&
          Object.values(stages).some((st) => st.output) &&
          !Object.values(stages).some((st) => st.streaming) && (
            <ResultActions
              {...resultContext}
              generationId={lastGenerationId}
              exportWith={Object.values(savedIds).filter((id) => id !== lastGenerationId)}
              courseId={courseId}
              itemId={itemId}
            />
          )}
        {/* Persistent AI-transparency notice under the staged results. */}
        <AiNotice variant={tool.assistiveGrading ? "assistive" : "generic"} />
      </div>
    </FormResultLayout>
  );
}
