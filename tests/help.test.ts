import { describe, it, expect } from "vitest";
import { getMessages, LOCALES } from "~/lib/i18n";
import {
  headingSlug,
  topicAnchors,
  getToolById,
  getToolHelpOverlay,
  getTopic,
  getTopicTitle,
  TOOL_OVERLAY_IDS,
  toolOverlayLangs,
  HELP_TOPIC_SLUGS,
  topicLangs,
} from "~/lib/help/registry";
import { getEnabledTools } from "~/lib/registry";
import { AGENTS } from "~/lib/agents/registry";
import { loc } from "~/lib/i18n/localized";

describe("help registry — tool resolution", () => {
  it("resolves a real tool by id and returns undefined for junk", () => {
    expect(getToolById("bloom-by-design")?.id).toBe("bloom-by-design");
    expect(getToolById("does-not-exist")).toBeUndefined();
    expect(getToolById("")).toBeUndefined();
  });

  it("gives every enabled tool a resolvable help page", () => {
    for (const tool of getEnabledTools()) {
      expect(getToolById(tool.id), `enabled tool "${tool.id}" must resolve`).toBeDefined();
    }
  });
});

describe("help registry — topics", () => {
  it("ships the core topics", () => {
    expect(HELP_TOPIC_SLUGS).toContain("getting-started");
    expect(HELP_TOPIC_SLUGS).toContain("context-profiles");
    expect(HELP_TOPIC_SLUGS).toContain("courses");
  });

  it("explains how saved results of the same tool are told apart", () => {
    expect(getTopic("saved-work", "nl")).toContain("wat je zelf invulde");
    expect(getTopic("saved-work", "en")).toContain("what you filled in yourself");
  });

  it("explains the schedule and what it fills in", () => {
    expect(getTopic("courses", "nl")).toContain("## Lesrooster");
    expect(getTopic("courses", "en")).toContain("## Schedule");
    expect(getTopic("courses", "nl")).toContain("**Lesrooster** op het tabblad Overzicht");
    expect(getTopic("courses", "en")).toContain("**Schedule** on the Overview tab");
  });

  it("explains the optional disciplines and how they set a lesson's length", () => {
    expect(getTopic("courses", "nl")).toContain("## Disciplines");
    expect(getTopic("courses", "nl")).toContain("**Uren per week**");
    expect(getTopic("courses", "en")).toContain("## Disciplines");
    expect(getTopic("courses", "en")).toContain("**Hours per week**");
  });

  it("explains how a new course starts, and the AI proposal of learning outcomes", () => {
    const nl = getTopic("courses", "nl");
    const en = getTopic("courses", "en");
    expect(nl).toContain("## Een nieuwe cursus beginnen");
    expect(en).toContain("## Starting a new course");
    for (const choice of [
      "**In grote lijnen ontwerpen:**",
      "**Begin met een document:**",
      "**Begin leeg:**",
    ])
      expect(nl).toContain(choice);
    for (const choice of [
      "**Design in broad outline:**",
      "**Start from a document:**",
      "**Start empty:**",
    ])
      expect(en).toContain(choice);
    expect(nl).toContain("**AI-voorstel**");
    expect(en).toContain("**AI proposal**");
  });

  it("explains step 2 of the wizard: the test programme, with the weights as a proposal", () => {
    const nl = getTopic("courses", "nl");
    const en = getTopic("courses", "en");
    expect(nl).toContain("**Volgende stap: het toetsprogramma**");
    expect(nl).toContain("**Toetsvormen die jullie gebruiken**");
    expect(nl).toContain("Weging (voorstel van de AI)");
    expect(en).toContain("**Next step: the test programme**");
    expect(en).toContain("**Assessment forms you use**");
    expect(en).toContain("Weight (the AI's proposal)");
  });

  it("explains asking again with a remark, and the Bloom level per covered outcome", () => {
    const nl = getTopic("courses", "nl");
    const en = getTopic("courses", "en");
    expect(nl).toContain("**Wat moet er anders?**");
    expect(nl).toContain("**Nieuw voorstel**");
    expect(nl).toContain("Bloom-niveau in deze toets");
    expect(en).toContain("**What should change?**");
    expect(en).toContain("**New proposal**");
    expect(en).toContain("Bloom level in this assessment");
  });

  it("explains step 3 of the wizard: the lesson series, with goals and the check", () => {
    const nl = getTopic("courses", "nl");
    const en = getTopic("courses", "en");
    expect(nl).toContain("**Volgende stap: de lessenreeks**");
    expect(nl).toContain("**Wensen voor de planning**");
    expect(nl).toContain("lesdoel");
    expect(en).toContain("**Next step: the lesson series**");
    expect(en).toContain("**Wishes for the planning**");
    expect(en).toContain("lesson goal");
  });

  it("explains the progress steps and the next step", () => {
    expect(getTopic("courses", "nl")).toContain("## Voortgang");
    expect(getTopic("courses", "nl")).toContain("**Volgende stap**");
    expect(getTopic("courses", "en")).toContain("## Progress");
    expect(getTopic("courses", "en")).toContain("**Next step**");
  });

  it("explains the tabs of the course page in the courses topic", () => {
    const nl = getTopic("courses", "nl");
    const en = getTopic("courses", "en");
    expect(nl).toContain("## De cursuspagina");
    for (const tab of [
      "Overzicht",
      "Leeruitkomsten",
      "Lessen en toetsen",
      "Controle",
      "Documenten en delen",
    ])
      expect(nl).toContain(`**${tab}:**`);
    expect(en).toContain("## The course page");
    for (const tab of [
      "Overview",
      "Learning outcomes",
      "Lessons and tests",
      "Check",
      "Documents and sharing",
    ])
      expect(en).toContain(`**${tab}:**`);
  });

  it("explains the role-agent review in the courses topic (P21.5)", () => {
    expect(getTopic("courses", "nl")).toContain("## Laat reviewen");
    expect(getTopic("courses", "en")).toContain("## Get a review");
  });

  it("explains the blueprint and the marking model, with parts and success criteria", () => {
    const nl = getTopic("courses", "nl");
    const en = getTopic("courses", "en");
    expect(nl).toContain("## Toetsmatrijs en nakijkmodel");
    expect(nl).toContain("**Onderdelen**");
    expect(nl).toContain("**Succescriteria**");
    expect(en).toContain("## Test blueprint and marking model");
    expect(en).toContain("**Parts**");
    expect(en).toContain("**Success criteria**");
  });

  it("explains starting from existing documents, completing and never overwriting", () => {
    const nl = getTopic("courses", "nl");
    const en = getTopic("courses", "en");
    expect(nl).toContain("## Beginnen met een bestaande module");
    expect(nl).toMatch(/toetsmatrijs en nakijkmodel tegelijk/);
    expect(nl).toContain("**Lege velden aanvullen**");
    expect(en).toContain("## Starting from an existing module");
    expect(en).toMatch(/test blueprint and marking model at once/);
    expect(en).toContain("**Fill in empty fields**");
  });

  it("explains that an assessment can be marked as supervised", () => {
    expect(getTopic("courses", "nl")).toContain("**onder toezicht**");
    expect(getTopic("courses", "en")).toContain("**supervised**");
  });

  it("describes every reviewer in its own section, so a new reviewer ships with its help", () => {
    expect(getTopicTitle("review-team", "nl")).toBe("Je reviewteam: wie er meekijkt");
    expect(getTopicTitle("review-team", "en")).toBe("Your review team: who reviews your course");
    for (const lang of LOCALES) {
      const topic = getTopic("review-team", lang) ?? "";
      for (const agent of AGENTS)
        expect(topic, `${lang}: ${agent.id}`).toContain(`## ${loc(agent.role, lang)}`);
    }
    for (const heading of [
      "## Kiezen wie er in je reviewteam zit",
      "## Wat een reviewer ziet",
      "## Wat een reviewer niet doet",
    ])
      expect(getTopic("review-team", "nl")).toContain(heading);
    for (const heading of [
      "## Choosing who is on your review team",
      "## What a reviewer sees",
      "## What a reviewer does not do",
    ])
      expect(getTopic("review-team", "en")).toContain(heading);
    expect(getTopic("courses", "nl")).toContain("(/help/review-team)");
    expect(getTopic("courses", "en")).toContain("(/help/review-team)");
  });

  it("guides a teacher through the BDB and BKE, from switching it on to handing in", () => {
    expect(getTopicTitle("bdb-bke", "nl")).toBe("Je BDB en BKE maken");
    expect(getTopicTitle("bdb-bke", "en")).toBe("Making your BDB and BKE");
    for (const heading of [
      "## Stap 0: de werkplaats aanzetten",
      "## Stap 5: rond af",
      "## Open plekken en het ingeleverde werk",
      "## Elke leeruitkomst apart inleveren",
      "## Verder in Word, en weer terug",
    ])
      expect(getTopic("bdb-bke", "nl")).toContain(heading);
    for (const heading of [
      "## Step 0: switch the workplace on",
      "## Step 5: finish",
      "## Open spots and the work you hand in",
      "## Hand in each learning outcome on its own",
      "## On in Word, and back again",
    ])
      expect(getTopic("bdb-bke", "en")).toContain(heading);
    expect(getTopic("bdb-bke", "nl")).toContain("Op aanvraag");
  });

  it("gives each heading an anchor, and the dossier route links to anchors that exist", () => {
    expect(headingSlug("Stap 3: vul aan met een tool")).toBe("stap-3-vul-aan-met-een-tool");
    expect(headingSlug("Één ÿ — café!")).toBe("een-y-cafe");
    for (const lang of LOCALES) {
      const anchors = topicAnchors("bdb-bke", lang);
      for (const a of Object.values(getMessages(lang).portfolioRoute.guideAnchors))
        expect(anchors, `${lang}: #${a}`).toContain(a);
    }
  });

  it("explains the progress block of the dossier and the milestones per learning outcome", () => {
    const nl = getTopic("bdb-bke", "nl");
    expect(nl).toContain("**Voortgang.**");
    expect(nl).toContain("Bewijs, Hoofdstuk, Laten beoordelen en Aangetoond");
    const en = getTopic("bdb-bke", "en");
    expect(en).toContain("**Progress.**");
    expect(en).toContain("Evidence, Chapter, Assessment and Shown");
  });

  it("names one coach button that reads content and language, and no separate proofread", () => {
    const nl = getTopic("bdb-bke", "nl");
    expect(nl).toContain("**Laat de coach meelezen.**");
    expect(nl).toContain("inhoud en taal in één keer");
    expect(nl).not.toContain("**Lees proef.**");
    const en = getTopic("bdb-bke", "en");
    expect(en).toContain("**Let the coach read along.**");
    expect(en).toContain("content and language in one go");
    expect(en).not.toContain("**Proofread.**");
  });

  it("explains the checklist of required evidence", () => {
    const nl = getTopic("bdb-bke", "nl");
    expect(nl).toContain("**Verplicht bewijs.**");
    expect(nl).toContain("Ja, dit hoort erbij");
    const en = getTopic("bdb-bke", "en");
    expect(en).toContain("**Required evidence.**");
    expect(en).toContain("Yes, this belongs here");
  });

  it("explains the tabs of the dossier and of each learning outcome", () => {
    const nl = getTopic("bdb-bke", "nl");
    expect(nl).toContain("**Tabbladen.**");
    expect(nl).toContain("twee: Werkblad en Bewijs");
    expect(nl).not.toMatch(/tabblad Hoofdstuk|tabblad Beoordelen/);
    const en = getTopic("bdb-bke", "en");
    expect(en).toContain("**Tabs.**");
    expect(en).toContain("two: Worksheet and Evidence");
    expect(en).not.toMatch(/Chapter tab|Assessment tab/);
  });

  it("explains the worksheet: the chapter beside the criteria, through the assessor's eyes", () => {
    const nl = getTopic("bdb-bke", "nl");
    expect(nl).toContain("**Werkblad.**");
    expect(nl).toContain("Door de bril van je assessor");
    expect(nl).toContain("Ik vind dit aangetoond");
    const en = getTopic("bdb-bke", "en");
    expect(en).toContain("**Worksheet.**");
    expect(en).toContain("Through your assessor's eyes");
    expect(en).toContain("I think this is shown");
  });

  it("says the chapter saves itself, with no save button to press", () => {
    const nl = getTopic("bdb-bke", "nl");
    expect(nl).toContain("Je hoofdstuk bewaart zichzelf");
    expect(nl).not.toMatch(/Sla je hoofdstuk (eerst )?op|sla je hoofdstuk op/);
    const en = getTopic("bdb-bke", "en");
    expect(en).toContain("Your chapter saves itself");
    expect(en).not.toMatch(/[Ss]ave your chapter/);
  });

  it("explains telling per part of the chapter (BDB step 6, worksheet step 2)", () => {
    const nl = getTopic("bdb-bke", "nl");
    expect(nl).toContain("**Vertel per onderdeel.**");
    expect(nl).toContain("*Begin met de vragen van de coach*");
    expect(nl).toContain("*Ik schrijf het zelf*");
    expect(nl).toContain("*Maak hier een eerste versie van*");
    expect(nl).toContain("*Alle onderdelen tegelijk*");
    expect(nl).toContain("Klik op een gele plek");
    expect(nl).not.toContain("Per criterium kun je dan een alinea laten opstellen");
    const en = getTopic("bdb-bke", "en");
    expect(en).toContain("**Tell it part by part.**");
    expect(en).toContain("*Start with the coach's questions*");
    expect(en).toContain("*I'll write it myself*");
    expect(en).toContain("*Make a first version of this*");
    expect(en).toContain("*All parts at once*");
    expect(en).toContain("Click a yellow spot");
  });

  it("explains asking all questions and drafting the whole chapter at once", () => {
    const nl = getTopic("bdb-bke", "nl");
    expect(nl).toContain("*Stel alle vragen*");
    expect(nl).toContain("*Stel het hoofdstuk op*");
    const en = getTopic("bdb-bke", "en");
    expect(en).toContain("*Ask all questions*");
    expect(en).toContain("*Draft the chapter*");
  });

  it("explains the teacher's week and the calendar file (P22.5)", () => {
    expect(getTopicTitle("week", "nl")).toBe("Je week");
    expect(getTopicTitle("week", "en")).toBe("Your week");
    expect(getTopic("week", "nl")).toContain("## In je agenda");
    expect(getTopic("week", "en")).toContain("## In your calendar");
  });

  it("has both nl and en for every topic (no half-translated topics)", () => {
    expect(HELP_TOPIC_SLUGS.length).toBeGreaterThan(0);
    for (const slug of HELP_TOPIC_SLUGS) {
      expect([...topicLangs(slug)].sort(), `topic "${slug}"`).toEqual(["en", "nl"]);
    }
  });

  it("returns per-language topic bodies and null for unknown slugs", () => {
    expect(getTopic("getting-started", "nl")).toContain("Aan de slag");
    expect(getTopic("getting-started", "en")).toContain("Getting started");
    expect(getTopic("does-not-exist", "nl")).toBeNull();
  });

  it("derives a topic title from its first H1", () => {
    expect(getTopicTitle("getting-started", "nl")).toBe("Aan de slag");
    expect(getTopicTitle("getting-started", "en")).toBe("Getting started");
    expect(getTopicTitle("context-profiles", "nl")).toBe("Je onderwijscontext instellen");
    // Unknown slug falls back to the slug itself.
    expect(getTopicTitle("does-not-exist", "nl")).toBe("does-not-exist");
  });
});

describe("help registry — tool overlays", () => {
  it("only lists overlay ids that match a real tool", () => {
    expect(TOOL_OVERLAY_IDS.length).toBeGreaterThan(0);
    for (const id of TOOL_OVERLAY_IDS) {
      expect(getToolById(id), `overlay "${id}" must match a tool`).toBeDefined();
    }
  });

  it("has both nl and en for every overlay present (no half-translated overlays)", () => {
    for (const id of TOOL_OVERLAY_IDS) {
      expect([...toolOverlayLangs(id)].sort(), `overlay "${id}"`).toEqual(["en", "nl"]);
    }
  });

  it("returns per-language overlay content and null when none exists", () => {
    const nl = getToolHelpOverlay("bloom-by-design", "nl");
    const en = getToolHelpOverlay("bloom-by-design", "en");
    expect(nl).toContain("Wanneer gebruik je deze tool?");
    expect(en).toContain("When to use this tool");
    expect(nl).not.toBe(en);
    expect(getToolHelpOverlay("totally-not-a-real-tool", "nl")).toBeNull();
  });
});
