import { about } from "./about";
import { account } from "./account";
import { admin } from "./admin";
import { adminErrors } from "./adminErrors";
import { adminPrivacy } from "./adminPrivacy";
import { adminSetup } from "./adminSetup";
import { agents } from "./agents";
import { auditLog } from "./auditLog";
import { aiLeave } from "./aiLeave";
import { aiNotice } from "./aiNotice";
import { announcements } from "./announcements";
import { assessmentDossier } from "./assessmentDossier";
import { assessmentModels } from "./assessmentModels";
import { auth } from "./auth";
import { calendar } from "./calendar";
import { chat } from "./chat";
import { confirm } from "./confirm";
import { connections } from "./connections";
import { copyBlocks } from "./copyBlocks";
import { courseBlended } from "./courseBlended";
import { courseCards } from "./courseCards";
import { coursePlace } from "./coursePlace";
import { courseCopy } from "./courseCopy";
import { courseDesign } from "./courseDesign";
import { courseDocuments } from "./courseDocuments";
import { courseEvaluation } from "./courseEvaluation";
import { courseImprovements } from "./courseImprovements";
import { courseMembers } from "./courseMembers";
import { courseTools } from "./courseTools";
import { courses } from "./courses";
import { designForm } from "./designForm";
import { designs } from "./designs";
import { documents } from "./documents";
import { dossierNote } from "./dossierNote";
import { error } from "./error";
import { exportResult } from "./exportResult";
import { features } from "./features";
import { feedback } from "./feedback";
import { footer } from "./footer";
import { help } from "./help";
import { home } from "./home";
import { jev } from "./jev";
import { language } from "./language";
import { lessonLabel } from "./lessonLabel";
import { lessonMode } from "./lessonMode";
import { lessonShare } from "./lessonShare";
import { menu } from "./menu";
import { meta } from "./meta";
import { modelAdmin } from "./modelAdmin";
import { nav } from "./nav";
import { organisation } from "./organisation";
import { pages } from "./pages";
import { people } from "./people";
import { pilot } from "./pilot";
import { platform } from "./platform";
import { portfolio } from "./portfolio";
import { portfolioBatch } from "./portfolioBatch";
import { portfolioCoherence } from "./portfolioCoherence";
import { portfolioExport } from "./portfolioExport";
import { portfolioFacts } from "./portfolioFacts";
import { portfolioGrill } from "./portfolioGrill";
import { portfolioGuided } from "./portfolioGuided";
import { portfolioOutline } from "./portfolioOutline";
import { portfolioPlan } from "./portfolioPlan";
import { portfolioQuotes } from "./portfolioQuotes";
import { portfolioReadiness } from "./portfolioReadiness";
import { portfolioRehearsal } from "./portfolioRehearsal";
import { portfolioRoute } from "./portfolioRoute";
import { portfolioStart } from "./portfolioStart";
import { portfolioVoice } from "./portfolioVoice";
import { portfolioWorksheet } from "./portfolioWorksheet";
import { privacy } from "./privacy";
import { programmes } from "./programmes";
import { projects } from "./projects";
import { referrals } from "./referrals";
import { resultActions } from "./resultActions";
import { rubricCalibrate } from "./rubricCalibrate";
import { rubricGroup } from "./rubricGroup";
import { settings } from "./settings";
import { sharing } from "./sharing";
import { speech } from "./speech";
import { start } from "./start";
import { teams } from "./teams";
import { toast } from "./toast";
import { tool } from "./tool";
import { toolHelp } from "./toolHelp";
import { tracks } from "./tracks";
import { twoFactor } from "./twoFactor";
import { usage } from "./usage";
import { utilities } from "./utilities";
import { vote } from "./vote";
import { week } from "./week";

/**
 * Dutch UI strings — the canonical source of truth for the message shape.
 * `Messages = typeof nl`, so every other locale must match this structure
 * (enforced by tests/i18n.test.ts). No `as const`: values widen to `string`
 * so other locales can supply their own translations.
 *
 * One file per namespace (`./<namespace>.ts`), listed alphabetically, so PRs
 * that touch different parts of the UI do not edit the same file. A new
 * namespace = a new file in nl/ and en/ plus one line here and in en/index.ts.
 *
 * Interpolation uses single-brace placeholders, e.g. "Niveau {n}". Resolve them
 * with `fmt()` from "~/lib/i18n/format".
 */
export const nl = {
  about,
  account,
  admin,
  adminErrors,
  adminPrivacy,
  adminSetup,
  agents,
  aiLeave,
  aiNotice,
  announcements,
  appName: "LimeOnIt",
  assessmentDossier,
  assessmentModels,
  auditLog,
  auth,
  calendar,
  chat,
  confirm,
  connections,
  copyBlocks,
  courseBlended,
  courseCards,
  courseCopy,
  courseDesign,
  courseDocuments,
  courseEvaluation,
  courseImprovements,
  courseMembers,
  coursePlace,
  courses,
  courseTools,
  designForm,
  designs,
  documents,
  dossierNote,
  error,
  exportResult,
  features,
  feedback,
  footer,
  help,
  home,
  jev,
  language,
  lessonLabel,
  lessonMode,
  lessonShare,
  menu,
  meta,
  modelAdmin,
  nav,
  organisation,
  pages,
  people,
  pilot,
  platform,
  portfolio,
  portfolioBatch,
  portfolioCoherence,
  portfolioExport,
  portfolioFacts,
  portfolioGrill,
  portfolioGuided,
  portfolioOutline,
  portfolioPlan,
  portfolioQuotes,
  portfolioReadiness,
  portfolioRehearsal,
  portfolioRoute,
  portfolioStart,
  portfolioVoice,
  portfolioWorksheet,
  privacy,
  programmes,
  projects,
  referrals,
  resultActions,
  rubricCalibrate,
  rubricGroup,
  settings,
  sharing,
  speech,
  start,
  tagline: "Evidence-based onderwijs ontwerpen met generatieve AI",
  teams,
  toast,
  tool,
  toolHelp,
  tracks,
  twoFactor,
  usage,
  utilities,
  vote,
  week,
};

export type Messages = typeof nl;
