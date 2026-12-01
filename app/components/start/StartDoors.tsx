/**
 * "Waar begin je mee?" (design routes, step 5, BESLUIT-2026-11-30-2): five doors and a tell box
 * at the top of Start. The story, typed or spoken, starts a course whose design form proposes the
 * outcomes (the existing prompt); behind the material door a file is read in the browser and
 * handed to that course's import. Each door also names the existing tools that fit it.
 */
import { useId, useState } from "react";
import { Form, Link } from "react-router";
import { DictateButton } from "~/components/DictateButton";
import { FileInput } from "~/components/FileInput";
import { Button, HelpText, Label, PageTitle, Textarea } from "~/components/ui";
import { DOC_ACCEPT_ATTR, filesToDocumentText } from "~/lib/documents/extract";
import { IMPORT_DOCUMENT_MAX } from "~/lib/courses/import";
import { fmt } from "~/lib/i18n/format";
import { type LocalizedText, loc } from "~/lib/i18n/localized";
import { useLocale, useT } from "~/lib/i18n/useT";
import { DOORS, type DoorId, TELL_MAX } from "~/lib/start/doors";
import { handDocument } from "~/lib/start/handoff";
import { cn } from "~/lib/utils";

export type DoorTools = Partial<Record<DoorId, { slug: string; name: LocalizedText }[]>>;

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
      <legend className="text-sm font-medium text-slate-800">{b.door}</legend>
      <p id={`${id}-door-hint`} className="text-xs text-slate-500">
        {b.doorHint}
      </p>
      <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        {DOORS.map((d) => (
          <label
            key={d.id}
            className={cn(
              "flex cursor-pointer items-start gap-2 rounded-xl border bg-white p-3 text-sm shadow-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-violet-500",
              door === d.id
                ? "border-violet-500 bg-violet-50"
                : "border-slate-200 hover:border-violet-300",
            )}
          >
            <input
              type="radio"
              name="door"
              value={d.id}
              checked={door === d.id}
              onChange={() => setDoor(d.id)}
              className="mt-1"
            />
            <span>
              <span className="block font-medium text-slate-900">{b.doors[d.id].title}</span>
              <span className="block text-slate-600">{b.doors[d.id].hint}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );

  return (
    <section aria-labelledby={`${id}-title`} className="flex flex-col gap-4">
      <div>
        <PageTitle id={`${id}-title`} className="font-display text-2xl font-medium tracking-tight">
          {b.title}
        </PageTitle>
        <p className="mt-1 max-w-[65ch] text-sm text-slate-600">{b.intro}</p>
      </div>
      {canDesign ? (
        <Form
          method="post"
          className="flex flex-col gap-4"
          onSubmit={() => handDocument(door === "material" ? (material?.text ?? "") : "")}
        >
          <input type="hidden" name="intent" value="tell" />
          {doors}
          <div>
            <Label htmlFor={`${id}-tell`}>{b.tell}</Label>
            <Textarea
              id={`${id}-tell`}
              name="text"
              rows={3}
              required
              maxLength={TELL_MAX}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={chosen?.placeholder}
              aria-describedby={chosen ? `${id}-example` : undefined}
              className="mt-1"
            />
            {chosen && (
              <HelpText id={`${id}-example`}>
                {fmt(b.example, { example: chosen.example })}
              </HelpText>
            )}
          </div>
          {door === "material" && (
            <div>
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
          <div className="flex flex-wrap items-center gap-3">
            <DictateButton
              lang={locale}
              field={b.tell}
              onText={(spoken) =>
                setText((now) => (now ? `${now} ${spoken}` : spoken).slice(0, TELL_MAX))
              }
            />
            <Button type="submit">{b.submit}</Button>
          </div>
        </Form>
      ) : (
        doors
      )}
      {doorTools.length > 0 && (
        <nav aria-label={b.tools}>
          <p className="text-sm font-medium text-slate-800">{b.tools}</p>
          <ul className="mt-1 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-sm">
            {doorTools.map((tool) => (
              <li key={tool.slug}>
                <Link
                  to={`/tools/${tool.slug}`}
                  className="font-medium text-violet-700 underline underline-offset-2 hover:text-violet-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700"
                >
                  {loc(tool.name, locale)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </section>
  );
}
