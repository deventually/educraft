import { createContext, type RefObject } from "react";
import type { ToolHelpView } from "~/lib/help/toolHelp";
import type { LocalizedText } from "~/lib/i18n/localized";
import type { Tool } from "~/lib/registry/types";

/** The state of the help on a tool page; see `ToolHelpProvider`. */
export type HelpTab = "steps" | "does" | "why";

export interface HelpState {
  tool: Tool;
  help: ToolHelpView;
  verbatim: { name: LocalizedText; text: string }[];
  open: boolean;
  toggle: () => void;
  close: () => void;
  tab: HelpTab;
  setTab: (tab: HelpTab) => void;
  /** The opened step, by index; null when none is. */
  step: number | null;
  pickStep: (index: number) => void;
  /** Open the panel at the step about this field, with the focus on it. */
  ask: (field: string) => void;
  stepOf: (field: string) => number;
  lit: ReadonlySet<string>;
  /** Set by `ask`: the panel moves the focus to this step once it shows it. */
  focusStep: RefObject<number | null>;
  button: RefObject<HTMLButtonElement | null>;
  beside: number;
  registerBeside: () => () => void;
}

export const HelpContext = createContext<HelpState | null>(null);
