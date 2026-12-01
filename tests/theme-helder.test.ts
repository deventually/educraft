import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The "Helder" house style (new design, 2026-12-01): paper and ink neutrals, a deep evergreen
 * for links, ink for the primary action, and the logo lime only for "chosen" and "now". The
 * Tailwind token names stay (slate/violet/leaf), so every screen follows the new values; these
 * tests pin the values and check them against WCAG 2.2 AA.
 */
const css = readFileSync(resolve(__dirname, "../app/app.css"), "utf8");

const token = (name: string): string => {
  const m = css.match(new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`token --color-${name} not found in app.css`);
  return m[1]!.toLowerCase();
};

const luminance = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};

const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

describe("Helder palette", () => {
  it("uses paper for the page and ink for text", () => {
    expect(token("slate-50")).toBe("#f4f5ef");
    expect(token("slate-900")).toBe("#141a10");
  });

  it("uses a deep evergreen as the brand colour for links", () => {
    expect(token("violet-600")).toBe("#0b5a32");
  });

  it("has the logo lime for 'chosen' and 'now', with its own ink and a soft tint", () => {
    expect(token("lime")).toBe("#c4ee4f");
    expect(token("lime-soft")).toBe("#eff8d0");
    expect(token("lime-ink")).toBe("#1c2a06");
  });
});

describe("Helder contrast (WCAG 2.2 AA)", () => {
  const paper = ["#ffffff", token("slate-50"), token("slate-100")];

  it("evergreen links read on every light surface", () => {
    for (const bg of paper) expect(contrast(token("violet-600"), bg)).toBeGreaterThanOrEqual(4.5);
  });

  it("white text reads on the ink primary button and its hover", () => {
    for (const bg of [token("slate-900"), token("slate-800")]) {
      expect(contrast("#ffffff", bg)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("lime ink reads on lime and on the soft lime tint", () => {
    expect(contrast(token("lime-ink"), token("lime"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token("slate-900"), token("lime-soft"))).toBeGreaterThanOrEqual(4.5);
  });

  it("a field's edge stands out from its surface (1.4.11, 3:1)", () => {
    // Inputs draw their edge in slate-400; it is the only thing that marks the field.
    for (const bg of ["#ffffff", token("slate-50")]) {
      expect(contrast(token("slate-400"), bg)).toBeGreaterThanOrEqual(3);
    }
  });
});

describe("Helder type", () => {
  it("sets headings in Bricolage Grotesque", () => {
    expect(css).toMatch(/--font-display:\s*"Bricolage Grotesque"/);
  });
});
