import type { Messages } from "~/lib/i18n";

type ReadMessages = Messages["portfolioWorksheet"]["read"];

/**
 * What the toast says after "Laat de coach meelezen": where content and language now are,
 * or which half did not work. Before the framework is confirmed the coach reads only the
 * language, which is not a failure.
 */
export function readDone(
  r: { missed?: "content" | "language" },
  confirmed: boolean,
  m: ReadMessages,
): string {
  if (r.missed === "language") return m.missedLanguage;
  if (r.missed === "content") return confirmed ? m.missedContent : m.doneLanguage;
  return m.done;
}
