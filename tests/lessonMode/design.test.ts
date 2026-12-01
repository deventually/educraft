import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { flatRoutes } from "../helpers/routes";

/**
 * Lesson mode in the "Helder" design (stuk 9): a dark room of its own, without the main menu.
 * The dark values live in `app/components/lessonMode/dark.css` as the same token names the rest
 * of the app uses, so every utility class follows; here they are checked against WCAG 2.2 AA.
 */
const css = readFileSync(resolve(__dirname, "../../app/components/lessonMode/dark.css"), "utf8");
const token = (name: string): string => {
  const m = css.match(new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`token --color-${name} not found in dark.css`);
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

// The dark surfaces text sits on: the page, cards, sunken fills and the brand-soft fill.
const surfaces = ["slate-50", "white", "slate-100", "violet-50"];

describe("lesson mode leaves the main menu out", () => {
  it("serves the teacher page outside the app shell, like the presenter screen", () => {
    const routes = flatRoutes();
    for (const page of ["teach", "screen"])
      expect(routes).toContainEqual({
        path: `/courses/:id/lessons/:lessonId/${page}`,
        file: `routes/courses.$id.lessons.$lessonId.${page}.tsx`,
        inShell: false,
      });
  });
});

describe("the dark lesson tokens meet WCAG 2.2 AA", () => {
  it.each([
    "slate-500",
    "slate-600",
    "slate-700",
    "slate-800",
    "slate-900",
    "violet-600",
    "violet-700",
    "amber-800",
    "red-600",
  ])("text in %s reads at 4.5:1 on every dark surface", (name) => {
    for (const surface of surfaces)
      expect(contrast(token(name), token(surface)), `${name} on ${surface}`).toBeGreaterThanOrEqual(
        4.5,
      );
  });

  it("the edge of a field and the focus ring stand out at 3:1", () => {
    for (const name of ["slate-400", "violet-600"])
      for (const surface of surfaces)
        expect(
          contrast(token(name), token(surface)),
          `${name} on ${surface}`,
        ).toBeGreaterThanOrEqual(3);
  });

  it("the three colours of a reading are told apart from the page at 3:1", () => {
    for (const name of ["green-600", "amber-400", "red-600"])
      for (const surface of surfaces)
        expect(
          contrast(token(name), token(surface)),
          `${name} on ${surface}`,
        ).toBeGreaterThanOrEqual(3);
  });
});
