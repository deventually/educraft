import { useT } from "~/lib/i18n/useT";

/** The text that goes to the AI, behind its own tab in the viewer: plain type on paper. */
export function AiTextPanel({ text }: { text: string }) {
  const t = useT().documents;
  return (
    <div
      // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable region must be keyboard-reachable
      tabIndex={0}
      className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain bg-slate-100 p-[clamp(12px,2cqi,22px)] focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-600"
    >
      <p className="text-xs text-slate-600">{t.aiHint}</p>
      <div className="rounded-md bg-white px-[clamp(20px,6cqi,64px)] py-[clamp(24px,6cqi,60px)] shadow-sm">
        {text ? (
          <p className="whitespace-pre-wrap font-mono text-[12.5px] leading-relaxed text-slate-900">
            {text}
          </p>
        ) : (
          <p className="text-sm text-slate-600">{t.aiEmpty}</p>
        )}
      </div>
    </div>
  );
}
