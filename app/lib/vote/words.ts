/**
 * Live voting: a statement's own words with the colours ("Klopt", "Weet ik niet", "Klopt niet").
 * The colours stay; a colour without words keeps its standard ones. A leaf module (only Zod), so
 * the lesson run and the vote schema both use it without an import cycle.
 */
import { z } from "zod";

/** The longest own answer or word (`CHOICE_MAX` in `choices.ts`). */
const WORD_MAX = 60;
const Word = z.string().trim().min(1).max(WORD_MAX);

export const WordsSchema = z
  .object({ green: Word.optional(), mixed: Word.optional(), red: Word.optional() })
  .strict();

export type ColourWords = { green?: string; mixed?: string; red?: string };
