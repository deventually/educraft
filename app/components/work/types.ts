import type { GenerationCourseLink, LinkTarget } from "~/lib/courses/links";
import type { LocalizedText } from "~/lib/i18n/localized";
import type { WorkKind } from "~/lib/work/library";

/** One piece of saved work as the "Mijn werk" loader hands it to the page. */
export interface WorkItem {
  id: string;
  toolName: LocalizedText;
  label?: string | null;
  kind: WorkKind | string | null;
  stageId: string | null;
  model: string;
  outputLanguage: string;
  outputMarkdown: string;
  createdAt: Date | string;
  /** The day it was made, in the institution's time zone. */
  day: string;
  courseLinks?: GenerationCourseLink[];
}

/** What every piece of work can be linked to or put in. */
export interface WorkTargets {
  courses: LinkTarget[];
  dossiers: { id: string; name: string }[];
}
