/**
 * "Waar begin je mee?" (design routes, step 5, BESLUIT-2026-11-30-2): five doors and a tell box
 * at the top of Start. The story, typed or spoken, starts a course whose design form proposes the
 * outcomes (the existing prompt); behind the material door a file is read in the browser and
 * handed to that course's import. Each door also names the existing tools that fit it.
 *
 * Helder: the doors are cards; the chosen one turns lime *and* gets a check, so the choice never
 * rests on colour alone. The tell box is one card with the field, its buttons and the tools.
 */
import { useId, useState } from "react";
import { Form, Link } from "react-router";
import {
  Activity,
  ArrowRight,
  Check,
  ClipboardCheck,
  FileText,
  type LucideIcon,
  Puzzle,
  Target,
} from "lucide-react";
import { DictateButton } from "~/components/DictateButton";
import { FileInput } from "~/components/FileInput";
import { Button, HelpText, Label } from "~/components/ui";
import { DOC_ACCEPT_ATTR, filesToDocumentText } from "~/lib/documents/extract";
import { IMPORT_DOCUMENT_MAX } from "~/lib/courses/import";
import { fmt } from "~/lib/i18n/format";
import { type LocalizedText, loc } from "~/lib/i18n/localized";
import { useLocale, useT } from "~/lib/i18n/useT";
import { DOORS, type DoorId, TELL_MAX } from "~/lib/start/doors";
import { handDocument } from "~/lib/start/handoff";
import { cn } from "~/lib/utils";

export type DoorTools = Partial<Record<DoorId, { slug: string; name: LocalizedText }[]>>;

const DOOR_ICONS: Record<DoorId, LucideIcon> = {
  learn: Target,
  do: Puzzle,
  assess: ClipboardCheck,
  material: FileText,
  happening: Activity,
};

const eyebrow = "text-xs font-semibold uppercase tracking-[0.08em] text-slate-500";

export function StartDoors({ canDesign, tools }: { canDesign: boolean; tools: DoorTools }) {
  const b = useT().start.begin;
  const locale = useLocale();
  const id = useId();
  const [door, setDoor] = useState<DoorId | null>(null);
  const [text, setText] = useState("");
  const [material, setMaterial] = useState<{ name: string; text: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const chosen = door ? b.doors[door] : null;
  const doorTools = door ? (tools[door] ?? []) : [];

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const files = [...(e.target.files ?? [])];
    if (!files.length) return;
    try {
      const read = await filesToDocumentText(files);
      setMaterial({
        name: files.map((f) => f.name).join(", "),
        text: read.text.trim().slice(0, IMPORT_DOCUMENT_MAX),
      });
      setFailed(false);
    } catch {
      setMaterial(null);
      setFailed(true);
    }
  }

  const doors = (
    <fieldset aria-describedby={`${id}-door-hint`}>
      <legend className="float-left mr-3 pb-3">
        <span className={eyebrow}>{b.door}</span>
      </legend>
      <p id={`${id}-door-hint`} className="pb-3 text-[13px] text-slate-500">
        {b.doorHint}
      </p>
      <div className="clear-both grid grid-cols-[repeat(auto-fit,minmax(min(190px,100%),1fr))] gap-2.5">
        {DOORS.map((d) => {
          const on = door === d.id;
          const Icon = DOOR_ICONS[d.id];
          return (
            <label
              key={d.id}
              className={cn(
                "relative flex min-h-[132px] cursor-pointer flex-col gap-2.5 rounded-[22px] border p-4 transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-violet-600",
                on
                  ? "border-lime bg-lime text-lime-ink shadow-md"
                  : "border-slate-200 bg-white hover:border-slate-300 hover:shadow-md motion-safe:hover:-translate-y-0.5",
              )}
            >
              <input
                type="radio"
                name="door"
                value={d.id}
                checked={on}
                onChange={() => setDoor(d.id)}
                className="absolute inset-0 size-full cursor-pointer appearance-none rounded-[22px] opacity-0"
              />
              {on && (
                <span
                  data-check
                  aria-hidden
                  className="absolute top-3.5 right-3.5 grid size-[22px] place-items-center rounded-full bg-slate-900 text-lime"
                >
                  <Check className="size-3.5" strokeWidth={3} />
                </span>
              )}
              <span
                aria-hidden
                className={cn(
                  "grid size-[38px] place-items-center rounded-xl",
                  on ? "bg-slate-900/10" : "bg-slate-100",
                )}
              >
                <Icon className="size-5" />
              </span>
              <span className="flex flex-col gap-1">
                <span className="text-[15px] leading-tight font-semibold">
                  {b.doors[d.id].title}
                </span>
                <span
                  className={cn(
                    "text-[13px] leading-snug",
                    on ? "text-lime-ink" : "text-slate-500",
                  )}
                >
                  {b.doors[d.id].hint}
                </span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );

  const toolsNav = doorTools.length > 0 && (
    <nav
      aria-label={b.tools}
      className={cn(
        "flex flex-wrap items-center gap-2 text-[13.5px]",
        canDesign && "border-t border-slate-200 bg-slate-100/50 px-6 py-3.5",
      )}
    >
      <p className="font-semibold text-slate-700">{b.tools}</p>
      <ul className="flex list-none flex-wrap gap-2 p-0">
        {doorTools.map((tool) => (
          <li key={tool.slug}>
            <Link
              to={`/tools/${tool.slug}`}
              className="inline-flex min-h-8 items-center rounded-full px-3.5 text-slate-900 ring-1 ring-slate-300 ring-inset hover:bg-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
            >
              {loc(tool.name, locale)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );

  return (
    <section aria-labelledby={`${id}-title`} className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        <h1
          id={`${id}-title`}
          className="font-display text-[clamp(1.7rem,4vw,2.05rem)] font-medium tracking-tight text-balance text-slate-900"
        >
          {b.title}
        </h1>
        <p className="max-w-[58ch] text-lg text-pretty text-slate-700">{b.intro}</p>
      </div>
      {canDesign ? (
        <Form
          method="post"
          className="flex flex-col gap-3.5"
          onSubmit={() => handDocument(door === "material" ? (material?.text ?? "") : "")}
        >
          <input type="hidden" name="intent" value="tell" />
          {doors}
          <div className="overflow-hidden rounded-[26px] border border-slate-400 bg-white shadow-lg has-[textarea:focus]:border-slate-900 has-[textarea:focus]:ring-2 has-[textarea:focus]:ring-violet-600/30">
            <label htmlFor={`${id}-tell`} className={cn(eyebrow, "block px-6 pt-5 pb-1")}>
              {b.tell}
            </label>
            <textarea
              id={`${id}-tell`}
              name="text"
              rows={3}
              required
              maxLength={TELL_MAX}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={chosen?.placeholder}
              aria-describedby={chosen ? `${id}-example` : undefined}
              className="block min-h-[108px] w-full resize-none border-0 bg-transparent px-6 pt-1.5 pb-2 text-lg text-slate-900 placeholder:text-slate-500 focus:outline-none"
            />
            {door === "material" && (
              <div className="px-6 pb-2">
                <Label htmlFor={`${id}-file`}>{b.file}</Label>
                <FileInput
                  id={`${id}-file`}
                  accept={DOC_ACCEPT_ATTR}
                  multiple
                  aria-describedby={`${id}-file-help`}
                  onChange={onFile}
                  className="mt-1"
                />
                <HelpText id={`${id}-file-help`}>
                  {failed
                    ? b.fileFailed
                    : material
                      ? fmt(b.fileRead, { name: material.name })
                      : b.fileHelp}
                </HelpText>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2.5 pt-3 pr-3.5 pb-3.5 pl-6">
              <p
                id={`${id}-example`}
                className="min-w-[min(100%,280px)] flex-1 text-[13px] text-slate-500"
              >
                {chosen && fmt(b.example, { example: chosen.example })}
              </p>
              <DictateButton
                lang={locale}
                field={b.tell}
                onText={(spoken) =>
                  setText((now) => (now ? `${now} ${spoken}` : spoken).slice(0, TELL_MAX))
                }
              />
              <Button type="submit">
                {b.submit}
                <ArrowRight className="size-4" aria-hidden />
              </Button>
            </div>
            {toolsNav}
          </div>
        </Form>
      ) : (
        <>
          {doors}
          {toolsNav}
        </>
      )}
    </section>
  );
}
