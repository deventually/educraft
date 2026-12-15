/**
 * Live voting: the three colours a class holds up (green, orange, red). A leaf module, so the
 * lesson run (`lessonMode/live.ts`) and a statement's own answers (`choices.ts`) both use it
 * without importing each other: that cycle left the lesson schema without its answer limits
 * whenever `choices.ts` loaded first.
 */
export const READINGS = ["green", "mixed", "red"] as const;
export type Reading = (typeof READINGS)[number];
