import type { Tool } from "~/lib/registry/types";
import { ALL_TOOLS } from "~/lib/registry";

/**
 * End-user help layer. Help pages are derived from the live tool registry (so
 * the overview never drifts) and enriched with optional hand-authored Markdown
 * overlays. This keeps `wiki/` for developers and `app/content/help/` for users.
 *
 * Files:
 *   app/content/help/tools/<toolId>.{nl,en}.md   — "how to use" per tool
 *   app/content/help/topics/<slug>.{nl,en}.md    — general topics
 *
 * Overlays are loaded at build time via import.meta.glob (?raw). A tool without
 * an overlay still has a help page (the registry-derived overview renders).
 */
const raw = import.meta.glob("../../content/help/**/*.md", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

export type HelpLang = "nl" | "en";

type Bucket = Record<string, Partial<Record<HelpLang, string>>>;

const overlays: { tools: Bucket; topics: Bucket } = { tools: {}, topics: {} };

for (const [path, content] of Object.entries(raw)) {
  const m = path.match(/\/content\/help\/(tools|topics)\/(.+)\.(nl|en)\.md$/);
  if (!m) continue;
  const kind = m[1] as "tools" | "topics";
  const base = m[2] as string;
  const lang = m[3] as HelpLang;
  overlays[kind][base] ??= {};
  overlays[kind][base][lang] = content;
}

export function getToolById(id: string): Tool | undefined {
  return ALL_TOOLS.find((t) => t.id === id);
}

/**
 * A tool's help file as written, with the `<!-- fields: … -->` comments that link its steps to
 * the form (read by `lib/help/toolHelp`), or null if none exists yet.
 */
export function rawToolHelpOverlay(id: string, lang: HelpLang): string | null {
  const o = overlays.tools[id];
  return o?.[lang] ?? o?.nl ?? o?.en ?? null;
}

/**
 * Hand-authored "how to use" overlay for a tool, ready to show, or null. A `<!-- fields: … -->`
 * comment ends its step's line, so the line is cut where it starts: no pattern over markup.
 */
export function getToolHelpOverlay(id: string, lang: HelpLang): string | null {
  const raw = rawToolHelpOverlay(id, lang);
  if (raw === null) return null;
  return raw
    .split("\n")
    .map((line) => {
      const at = line.indexOf("<!-- fields:");
      return at === -1 ? line : line.slice(0, at).trimEnd();
    })
    .join("\n");
}

/** Tool ids that ship a hand-authored overlay (for parity checks). */
export const TOOL_OVERLAY_IDS: string[] = Object.keys(overlays.tools).sort();

export function toolOverlayLangs(id: string): HelpLang[] {
  return Object.keys(overlays.tools[id] ?? {}) as HelpLang[];
}

/** Slugs of general help topics (getting started, context profiles, …). */
export const HELP_TOPIC_SLUGS: string[] = Object.keys(overlays.topics).sort();

export function getTopic(slug: string, lang: HelpLang): string | null {
  const o = overlays.topics[slug];
  return o?.[lang] ?? o?.nl ?? o?.en ?? null;
}

export function topicLangs(slug: string): HelpLang[] {
  return Object.keys(overlays.topics[slug] ?? {}) as HelpLang[];
}

/** First Markdown H1 of a topic, used as its title in the index/nav. */
export function getTopicTitle(slug: string, lang: HelpLang): string {
  const body = getTopic(slug, lang) ?? "";
  const m = body.match(/^#\s+(.+)$/m);
  return m?.[1]?.trim() ?? slug;
}

/** A heading's anchor: lower case, without accents, words joined by "-". */
export function headingSlug(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** The anchors of a topic's section headings (## and deeper), as the help page sets them. */
export function topicAnchors(slug: string, lang: HelpLang): string[] {
  const body = getTopic(slug, lang) ?? "";
  return [...body.matchAll(/^#{2,6}\s+(.+)$/gm)].map((m) => headingSlug(m[1] ?? ""));
}
