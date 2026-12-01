/**
 * Material told on Start goes to the course's import (design routes, step 5, door 4). The
 * document is read in the browser and its text waits in this tab's sessionStorage until the
 * import on the new course takes it, once: the original never leaves the browser, and the text
 * only goes after the import's own overview (anonymiseerpoort step 4).
 */
const KEY = "limeonit:start-document";

export function handDocument(text: string): void {
  try {
    if (text) sessionStorage.setItem(KEY, text);
    else sessionStorage.removeItem(KEY);
  } catch {
    // Without storage the teacher picks the file again on the course.
  }
}

/** The handed document, removed as it is taken; null when there is none. */
export function takeDocument(): string | null {
  try {
    const text = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    return text || null;
  } catch {
    return null;
  }
}
