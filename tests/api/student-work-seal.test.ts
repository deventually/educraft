import { afterEach, describe, expect, it, vi } from "vitest";
import {
  openStudentWork,
  sealStudentWork,
  studentWorkKeptHere,
} from "~/server/studentWorkSeal.server";

// Originals of student work kept for the teacher (BESLUIT-2026-12-01-2) are stored only
// sealed: AES-256-GCM, a fresh nonce per item, so the database alone never shows them.

describe("sealing student work", () => {
  it("gives back exactly what went in, and nothing readable in between", () => {
    const report = new TextEncoder().encode("Stageverslag van Jan Jansen");
    const sealed = sealStudentWork(report);
    expect(Buffer.from(sealed).includes(Buffer.from("Jan Jansen"))).toBe(false);
    expect(new TextDecoder().decode(openStudentWork(sealed))).toBe("Stageverslag van Jan Jansen");
  });

  it("seals the same text differently each time", () => {
    const text = new TextEncoder().encode("zelfde");
    expect(Buffer.from(sealStudentWork(text)).equals(Buffer.from(sealStudentWork(text)))).toBe(
      false,
    );
  });

  it("refuses a sealed item that was changed", () => {
    const sealed = sealStudentWork(new TextEncoder().encode("verslag"));
    sealed[sealed.length - 1] = (sealed.at(-1) ?? 0) ^ 1;
    expect(() => openStudentWork(sealed)).toThrow();
  });
});

describe("the key", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("keeps nothing in production without a key of its own", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("STUDENT_WORK_KEY", "");
    expect(studentWorkKeptHere()).toBe(false);
    expect(() => sealStudentWork(new Uint8Array([1]))).toThrow();
  });

  it("keeps nothing without a key when the process does not say it is development", () => {
    vi.stubEnv("NODE_ENV", "");
    vi.stubEnv("STUDENT_WORK_KEY", "");
    expect(studentWorkKeptHere()).toBe(false);
  });

  it("uses the key it is given, and refuses one of the wrong length", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("STUDENT_WORK_KEY", Buffer.alloc(32, 7).toString("base64"));
    expect(studentWorkKeptHere()).toBe(true);
    const sealed = sealStudentWork(new Uint8Array([1, 2, 3]));
    vi.stubEnv("STUDENT_WORK_KEY", Buffer.alloc(32, 8).toString("base64"));
    expect(() => openStudentWork(sealed)).toThrow();
    vi.stubEnv("STUDENT_WORK_KEY", "kort");
    expect(() => studentWorkKeptHere()).toThrow();
  });
});
