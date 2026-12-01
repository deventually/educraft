import { Link } from "react-router";
import { ChevronRight, MessagesSquare, Sparkles } from "lucide-react";
import { ToolIcon } from "~/components/ToolIcon";
import { ToolSubtitle } from "~/components/ToolTitle";
import { modeOf, type ToolKind } from "~/lib/registry/modes";
import type { Tool } from "~/lib/registry/types";
import { cn } from "~/lib/utils";
import type { useT } from "~/lib/i18n/useT";
import { fmt } from "~/lib/i18n/format";
import { loc } from "~/lib/i18n/localized";
import type { Locale } from "~/lib/i18n";
import { PageTitle } from "~/components/ui";
import { HelpToggle } from "./ToolHelp";

type T = ReturnType<typeof useT>;

/**
 * Compact "command bar" header: the tool's name and what it does, with one button
 * "Hoe werkt dit?" that opens the help panel beside the form (stuk 3 of the new design;
 * the steps, what the tool does and does not do, and its rationale and source live there).
 * A workspace that fills the page height (a chat) gets the slimmest bar: one line, the
 * tagline inside the help panel.
 */
export function ToolHeader({ tool, locale, t }: { tool: Tool; locale: Locale; t: T }) {
  const mode = modeOf(tool);

  // A chat fills the page height, so its header shrinks to one slim bar: every line spent
  // here is a line less of conversation. The tagline then waits in the help panel.
  const compact = mode.fillsHeight;
  const tagline = loc(tool.tagline, locale);

  return (
    <div className={compact ? "mb-3" : "mb-6"}>
      <nav
        aria-label={t.tool.breadcrumb}
        className={cn(
          "flex items-center gap-1.5 text-[13px] text-slate-500",
          compact ? "mb-1.5" : "mb-3",
        )}
      >
        <Link to="/tools" className="transition-colors hover:text-violet-600">
          {t.nav.tools}
        </Link>
        <ChevronRight className="size-3.5 text-slate-400" aria-hidden />
        <span className="truncate font-medium text-slate-700">{loc(tool.name, locale)}</span>
      </nav>

      <div
        className={cn(
          "flex rounded-2xl border border-slate-200 bg-white shadow-sm",
          compact
            ? "flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3 py-2 sm:px-4"
            : "flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-5 sm:p-5",
        )}
      >
        <div className={cn("flex min-w-0 items-center", compact ? "gap-2.5" : "gap-3.5")}>
          <span
            className={cn(
              "grid shrink-0 place-items-center bg-violet-50 text-violet-600",
              compact ? "size-9 rounded-[10px]" : "size-[52px] rounded-[14px]",
            )}
          >
            <ToolIcon name={tool.icon} className={compact ? "size-5" : "size-6"} />
          </span>
          <div className="min-w-0">
            <div
              className={cn(
                "flex flex-wrap items-center",
                compact ? "gap-x-2 gap-y-0.5" : "gap-2.5",
              )}
            >
              <PageTitle>{loc(tool.name, locale)}</PageTitle>
              <KindPill kind={mode.kind} stages={tool.stages.length} t={t} />
            </div>
            <ToolSubtitle
              subtitle={tool.subtitle}
              locale={locale}
              className={compact ? "truncate" : "mt-0.5"}
            />
            {!compact && (
              <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-slate-600 sm:line-clamp-1">
                {tagline}
              </p>
            )}
          </div>
        </div>

        <div className={cn("flex shrink-0", compact ? "ml-auto" : "sm:self-center")}>
          <HelpToggle compact={compact} />
        </div>
      </div>
    </div>
  );
}

/** What kind of tool this is, next to its name: a chat, a form, or a number of stages. */
function KindPill({ kind, stages, t }: { kind: ToolKind; stages: number; t: T }) {
  if (kind === "multiStage") return <StagePill count={stages} t={t} />;
  const chat = kind === "chat";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full py-0.5 pl-1.5 pr-2 text-[11px] font-semibold",
        chat ? "bg-slate-100 text-slate-600" : "bg-violet-50 text-violet-700",
      )}
    >
      {chat ? (
        <MessagesSquare className="size-3" aria-hidden />
      ) : (
        <Sparkles className="size-3" aria-hidden />
      )}
      {chat ? t.home.mode.chatbot : t.home.mode.generator}
    </span>
  );
}

function StagePill({ count, t }: { count: number; t: T }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#ecdcc0] bg-amber-50 py-0.5 pl-2 pr-2.5 text-xs font-semibold text-brass-600">
      <span className="flex gap-0.5" aria-hidden>
        {["d1", "d2", "d3", "d4"].slice(0, Math.min(count, 4)).map((d) => (
          <span key={d} className="size-[5px] rounded-full bg-brass-500" />
        ))}
      </span>
      {fmt(t.home.stages, { count })}
    </span>
  );
}
