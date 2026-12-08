/**
 * Live voting (BESLUIT-2026-12-08-1): the short code a student types or scans to reach the
 * ballot of a lesson. No look-alikes (0/O, 1/I), so a code read from a projector is typed right.
 */
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const VOTE_CODE_LENGTH = 6;

export function newVoteCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(VOTE_CODE_LENGTH));
  // 256 is a multiple of 32: every character is equally likely.
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

/** The code in what a student typed (spaces, dashes and lower case allowed), or null. */
export function readVoteCode(raw: string): string | null {
  const code = raw.replace(/[\s-]/g, "").toUpperCase();
  return code.length === VOTE_CODE_LENGTH && [...code].every((c) => ALPHABET.includes(c))
    ? code
    : null;
}
