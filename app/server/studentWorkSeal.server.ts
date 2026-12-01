/**
 * Seals the originals of student work that a teacher keeps to go on with later
 * (BESLUIT-2026-12-01-2): AES-256-GCM with a fresh nonce per item, under the key in
 * `STUDENT_WORK_KEY` (32 bytes, base64). In development and tests a fixed key stands in;
 * anywhere else without a key nothing is kept (`studentWorkKeptHere` is false).
 * A sealed item is nonce (12) + tag (16) + ciphertext. Read at call time, so tests can stub.
 */
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { studentWorkKey } from "./env.server";

const NONCE = 12;
const TAG = 16;

function key(): Buffer | null {
  const raw = studentWorkKey();
  if (raw) {
    const bytes = Buffer.from(raw, "base64");
    if (bytes.length !== 32) throw new Error("STUDENT_WORK_KEY must be 32 bytes, base64");
    return bytes;
  }
  // Only a development or test process may use the fixed key; anything else keeps nothing.
  const env = process.env.NODE_ENV;
  if (env !== "development" && env !== "test") return null;
  return createHash("sha256").update("limeonit-dev-student-work-key").digest();
}

/** Whether originals of student work can be kept on this server. */
export function studentWorkKeptHere(): boolean {
  return key() !== null;
}

export function sealStudentWork(plain: Uint8Array): Uint8Array {
  const k = key();
  if (!k) throw new Error("No STUDENT_WORK_KEY: student work is not kept");
  const nonce = randomBytes(NONCE);
  const cipher = createCipheriv("aes-256-gcm", k, nonce);
  const data = Buffer.concat([cipher.update(plain), cipher.final()]);
  return new Uint8Array(Buffer.concat([nonce, cipher.getAuthTag(), data]));
}

export function openStudentWork(sealed: Uint8Array): Uint8Array {
  const k = key();
  if (!k) throw new Error("No STUDENT_WORK_KEY: student work is not kept");
  const buf = Buffer.from(sealed);
  const decipher = createDecipheriv("aes-256-gcm", k, buf.subarray(0, NONCE), {
    authTagLength: TAG,
  });
  decipher.setAuthTag(buf.subarray(NONCE, NONCE + TAG));
  return new Uint8Array(
    Buffer.concat([decipher.update(buf.subarray(NONCE + TAG)), decipher.final()]),
  );
}
