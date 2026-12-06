/**
 * A small window that floats above the teacher's presentation (PowerPoint, Slides, Canva): the
 * browser's Document Picture-in-Picture window where there is one (Chrome, Edge), otherwise a
 * small popup of the same page. Either way it is a window of this page, so React renders into it
 * with a portal and the run stays one run: no channel, nothing to the server.
 */
import { useCallback, useEffect, useRef, useState } from "react";

interface PictureInPicture {
  requestWindow(options: { width: number; height: number }): Promise<Window>;
}

const SIZE = { width: 360, height: 240 };
const POPUP_NAME = "limeonit-timer";

/** The page's styles in the new window, so it looks like lesson mode. */
function copyStyles(to: Document) {
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      const style = to.createElement("style");
      style.textContent = Array.from(sheet.cssRules, (r) => r.cssText).join("\n");
      to.head.append(style);
    } catch {
      // A sheet from another origin cannot be read: link it instead.
      if (!sheet.href) continue;
      const link = to.createElement("link");
      link.rel = "stylesheet";
      link.href = sheet.href;
      to.head.append(link);
    }
  }
}

async function openWindow(): Promise<Window | null> {
  const pip = (window as { documentPictureInPicture?: PictureInPicture }).documentPictureInPicture;
  if (pip) {
    try {
      return await pip.requestWindow(SIZE);
    } catch {
      // Refused (one is already open elsewhere, or not allowed here): try a popup.
    }
  }
  return window.open("", POPUP_NAME, `popup,width=${SIZE.width},height=${SIZE.height}`);
}

/** `open` resolves `false` when the browser gave no window (a blocked popup). */
export function useFloatingWindow(title: string, lang: string) {
  const [win, setWin] = useState<Window | null>(null);
  const current = useRef<Window | null>(null);

  const close = useCallback(() => {
    const w = current.current;
    current.current = null;
    setWin(null);
    w?.close();
  }, []);

  const open = useCallback(async () => {
    const w = await openWindow();
    if (!w) return false;
    w.document.title = title;
    w.document.documentElement.lang = lang;
    copyStyles(w.document);
    // The teacher closes it with the window's own button.
    w.addEventListener("pagehide", () => {
      if (current.current !== w) return;
      current.current = null;
      setWin(null);
    });
    current.current = w;
    setWin(w);
    return true;
  }, [title, lang]);

  // Leaving the lesson, or ending it, closes the window.
  useEffect(() => close, [close]);

  return { win, open, close };
}
