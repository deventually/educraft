import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The colour pairs of the dossier in the "Helder" design (stuk 10), against WCAG 2.2 AA:
 * the dark Vandaag block and the criterion blocks.
 */
const css = readFileSync(resolve(__dirname, "../app/app.css"), "utf8");

const token = (name: string): string => {
  const m = css.match(new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`token --color-${name} not found in app.css`);
  return m[1]!;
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

describe("Vandaag, the dark block", () => {
  const ink = token("slate-900");

  it("reads its text, eyebrow and links on ink (4.5:1)", () => {
    for (const fg of [token("slate-50"), token("slate-200"), token("slate-300"), token("lime")]) {
      expect(contrast(fg, ink), fg).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("shows the lime focus ring and the lime button on ink (3:1)", () => {
    expect(contrast(token("lime"), ink)).toBeGreaterThanOrEqual(3);
  });
});

describe("the criterion blocks", () => {
  const surfaces = ["#ffffff", token("lime-soft")];

  it("draw their edge and fills at 3:1 on the card and on today's row (1.4.11)", () => {
    for (const bg of surfaces) {
      expect(contrast(token("slate-400"), bg), `edge on ${bg}`).toBeGreaterThanOrEqual(3);
      expect(contrast(token("violet-600"), bg), `ink fill on ${bg}`).toBeGreaterThanOrEqual(3);
    }
  });

  it("tell the coach block and the shown block apart by lightness, not hue alone (3:1)", () => {
    expect(contrast(token("lime-deep"), token("violet-600"))).toBeGreaterThanOrEqual(3);
  });
});
