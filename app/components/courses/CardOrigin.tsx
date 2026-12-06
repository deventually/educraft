/**
 * Where a card was copied from and to (Ontwerpen per vorm, deel 7): "Kopie van <ontwerp> (dag)"
 * on a copy and "Gekopieerd naar <ontwerpen>" on the original, so a teacher sees where a lesson
 * also lives. A copy is its own version; this only shows the way back. A design is a link only
 * when the teacher can open it (`open`); the page's loader fills the context.
 */
import { createContext, type ReactNode, useContext } from "react";
import { Link } from "react-router";
import type { CardOriginData } from "~/lib/courses/origin";
import type { CopyOrigin } from "~/lib/courses/types";
import { fmtDate } from "~/lib/portfolio/format";
import { fmt } from "~/lib/i18n/format";
import { useLocale, useT } from "~/lib/i18n/useT";
import { Tag } from "./ItemCard";

const Origins = createContext<CardOriginData>({ copies: {}, open: [] });

export function CardOrigins({ value, children }: { value: CardOriginData; children: ReactNode }) {
  return <Origins.Provider value={value}>{children}</Origins.Provider>;
}

const linkClass = "underline underline-offset-2";

/** The origin and copies of one card, as tags next to its kind. */
export function OriginTags({ card }: { card: { id: string; copiedFrom?: CopyOrigin } }) {
  const p = useT().coursePlace;
  const locale = useLocale();
  const { copies, open } = useContext(Origins);
  const from = card.copiedFrom;
  const to = copies[card.id] ?? [];
  const canOpen = (id: string) => open.includes(id);
  const label = from
    ? fmt(p.copiedFrom, { name: from.name, date: fmtDate(`${from.at}T12:00:00`, locale) })
    : "";
  return (
    <>
      {from && (
        <Tag line>
          {canOpen(from.designId) ? (
            <Link to={`/courses/${from.designId}`} className={linkClass}>
              {label}
            </Link>
          ) : (
            label
          )}
        </Tag>
      )}
      {to.length > 0 && (
        <Tag line>
          <span>
            {p.copiedTo}{" "}
            {to.map((d, i) => (
              <span key={d.id}>
                {i > 0 && ", "}
                {canOpen(d.id) ? (
                  <Link to={`/courses/${d.id}`} className={linkClass}>
                    {d.name}
                  </Link>
                ) : (
                  d.name
                )}
              </span>
            ))}
          </span>
        </Tag>
      )}
    </>
  );
}
