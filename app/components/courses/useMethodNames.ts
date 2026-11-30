import { getMethod } from "~/lib/methods/catalogue";
import { STRATEGIES, type StrategyId } from "~/lib/methods/strategies";
import { useLocale } from "~/lib/i18n/useT";

/** The names a teacher reads for a catalogue method and its learning strategies. */
export function useMethodNames() {
  const locale = useLocale();
  return {
    /** The method's name; the id itself for a method the catalogue no longer has. */
    method: (id: string) => getMethod(id)?.name[locale] ?? id,
    /** The strategies' names in the catalogue's order, joined; "" for none. */
    strategies: (ids: readonly StrategyId[] = []) =>
      STRATEGIES.filter((s) => ids.includes(s.id))
        .map((s) => s.name[locale])
        .join(", "),
  };
}
