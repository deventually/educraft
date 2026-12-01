import type { Tool } from "~/lib/registry/types";
import { loc } from "~/lib/i18n/localized";
import { rawToolHelpOverlay, toolOverlayLangs, type HelpLang } from "./registry";

/**
 * The help panel on a tool page (new design, stuk 3): Stappen, Wel en niet, Onderbouwing.
 * Its text is read from the tool's own help file (`app/content/help/tools/<id>.<lang>.md`), so
 * the panel and the full help page say the same. A step names the form fields it is about in
 * a Markdown comment, which no Markdown view shows:
 *
 *   1. **Upload het document.** PDF of Word. <!-- fields: document -->
 *
 * `toolHelpIssues` checks at boot that every named field exists in that tool.
 */
export interface ToolHelpStep {
  title: string;
  /** Markdown. */
  detail: string;
  fields: string[];
}

export interface ToolHelp {
  steps: ToolHelpStep[];
  /** Markdown items. */
  does: string[];
  doesNot: string[];
  tips: string[];
}

/** The headings the help files use, per language. */
const HEADINGS: Record<
  HelpLang,
  { steps: string; doesAndNot: string; does: string; doesNot: string; tips: string }
> = {
  nl: {
    steps: "Hoe werkt het?",
    doesAndNot: "Wat de tool wél en niet doet",
    does: "Wel",
    doesNot: "Niet",
    tips: "Tips",
  },
  en: {
    steps: "How does it work?",
    doesAndNot: "What the tool does and does not do",
    does: "Does",
    doesNot: "Does not",
    tips: "Tips",
  },
};

const FIELDS = /<!--\s*fields:\s*([^>]*?)\s*-->/;

/** The lines under a heading of this level, up to the next heading of the same or a higher level. */
function section(lines: string[], level: number, title: string): string[] {
  const start = lines.findIndex((l) => l.trim() === `${"#".repeat(level)} ${title}`);
  if (start === -1) return [];
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((l) => new RegExp(`^#{1,${level}}\\s`).test(l));
  return end === -1 ? rest : rest.slice(0, end);
}

/** The items of a list (`- ` or `1. `), each with its indented continuation lines. */
function items(lines: string[], marker: RegExp): string[] {
  const out: string[] = [];
  for (const line of lines) {
    if (marker.test(line)) out.push(line.replace(marker, "").trim());
    else if (/^\s+\S/.test(line) && out.length > 0) out[out.length - 1] += ` ${line.trim()}`;
  }
  return out;
}

const BULLET = /^[-*]\s+/;

function step(item: string): ToolHelpStep {
  const fields = (item.match(FIELDS)?.[1] ?? "")
    .split(",")
    .map((f) => f.trim())
    .filter(Boolean);
  const text = item.replace(FIELDS, "").trim();
  const bold = text.match(/^\*\*(.+?)\*\*\s*(.*)$/);
  if (!bold) return { title: text, detail: "", fields };
  return {
    title: (bold[1] ?? "").replace(/[.:]$/, "").trim(),
    detail: (bold[2] ?? "").replace(/^[,—–:-]\s*/, "").trim(),
    fields,
  };
}

export function parseToolHelp(markdown: string, lang: HelpLang): ToolHelp {
  const h = HEADINGS[lang];
  const lines = markdown.split("\n");
  const doesAndNot = section(lines, 2, h.doesAndNot);
  return {
    steps: items(section(lines, 2, h.steps), /^\d+\.\s+/).map(step),
    does: items(section(doesAndNot, 3, h.does), BULLET),
    doesNot: items(section(doesAndNot, 3, h.doesNot), BULLET),
    tips: items(section(lines, 2, h.tips), BULLET),
  };
}

/** What the panel shows: the parsed help with each step's fields and their labels. */
export interface ToolHelpView extends Omit<ToolHelp, "steps"> {
  steps: (Omit<ToolHelpStep, "fields"> & { fields: { name: string; label: string }[] })[];
}

function fieldsOf(tool: Tool) {
  return [...tool.inputs, ...tool.stages.flatMap((s) => s.inputs ?? [])];
}

export function toolHelpFor(tool: Tool, lang: HelpLang): ToolHelpView {
  const help = parseToolHelp(rawToolHelpOverlay(tool.id, lang) ?? "", lang);
  const inputs = fieldsOf(tool);
  return {
    ...help,
    steps: help.steps.map((s) => ({
      ...s,
      fields: s.fields.flatMap((name) => {
        const field = inputs.find((f) => f.name === name);
        return field ? [{ name, label: loc(field.label, lang) }] : [];
      }),
    })),
  };
}

/** The help file in exactly this language (no fallback to the other one). */
function ownOverlay(id: string, lang: HelpLang): string | null {
  return toolOverlayLangs(id).includes(lang) ? rawToolHelpOverlay(id, lang) : null;
}

/** Boot check: every tool has a help file per language, and its steps name existing fields. */
export function toolHelpIssues(
  tools: Tool[],
  overlay: (id: string, lang: HelpLang) => string | null = ownOverlay,
): string[] {
  const issues: string[] = [];
  for (const tool of tools) {
    const names = new Set(fieldsOf(tool).map((f) => f.name));
    for (const lang of ["nl", "en"] as const) {
      const markdown = overlay(tool.id, lang);
      if (!markdown) {
        issues.push(`${tool.id} (${lang}): no help file`);
        continue;
      }
      parseToolHelp(markdown, lang).steps.forEach((s, i) => {
        for (const f of s.fields)
          if (!names.has(f))
            issues.push(`${tool.id} (${lang}): step ${i + 1} names unknown field ${f}`);
      });
    }
  }
  return issues;
}
