import type { ChatMessage, OutputLanguage } from "~/lib/registry/types";

const LABELS: Record<OutputLanguage, { user: string; assistant: string }> = {
  nl: { user: "Jij", assistant: "Assistent" },
  en: { user: "You", assistant: "Assistant" },
};

/**
 * Collapse a multi-turn chat into a single Markdown document so the whole
 * session is stored (and shown on the Projects page) as one artifact rather
 * than one row per turn. Each turn keeps its content verbatim — fenced code
 * blocks survive intact and can be syntax-highlighted on render.
 */
export function buildChatTranscript(messages: ChatMessage[], language: OutputLanguage): string {
  const labels = LABELS[language] ?? LABELS.nl;
  return messages
    .filter((m) => m.content.trim().length > 0)
    .map((m) => `**${labels[m.role]}:**\n\n${m.content.trim()}`)
    .join("\n\n");
}

/**
 * The turns of a saved transcript, for going on with the conversation (from "Mijn werk"). A
 * turn starts at a label line on its own (`**Jij:**` between blank lines), exactly as
 * `buildChatTranscript` writes it; text that is not a transcript gives no turns.
 */
export function parseChatTranscript(markdown: string, language: OutputLanguage): ChatMessage[] {
  const labels = LABELS[language] ?? LABELS.nl;
  const roles = new Map<string, ChatMessage["role"]>([
    [`**${labels.user}:**`, "user"],
    [`**${labels.assistant}:**`, "assistant"],
  ]);
  const turns: ChatMessage[] = [];
  const parts = `\n\n${markdown}`.split(/\n\n(\*\*[^*\n]+:\*\*)\n\n/);
  if (parts[0]?.trim()) return [];
  for (let i = 1; i < parts.length; i += 2) {
    const role = roles.get(parts[i] ?? "");
    if (!role) return [];
    turns.push({ role, content: (parts[i + 1] ?? "").trim() });
  }
  return turns;
}
