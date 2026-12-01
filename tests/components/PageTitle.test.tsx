import { readdirSync, readFileSync, statSync } from "node:fs";
import { relative, resolve } from "node:path";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { PageTitle } from "~/components/ui";

// happy-dom loads no stylesheet, so axe can't compute real contrast.
const axeOpts = { rules: { "color-contrast": { enabled: false } } };

describe("PageTitle", () => {
  it("is the page's h1 at the Tools page size, and passes props through", async () => {
    const { container } = render(
      <main>
        <PageTitle id="page-title" className="mt-2">
          Tools
        </PageTitle>
      </main>,
    );
    const h1 = screen.getByRole("heading", { level: 1, name: "Tools" });
    expect(h1).toHaveAttribute("id", "page-title");
    expect(h1).toHaveClass("font-display", "text-[clamp(1.7rem,4vw,2.05rem)]", "mt-2");
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("keeps its size: a className can place it, not resize it", () => {
    render(<PageTitle className="text-lg">Chat</PageTitle>);
    expect(screen.getByRole("heading", { level: 1 })).not.toHaveClass("text-lg");
  });
});

/**
 * Every screen's h1 is the same size (2026-12-01): it is a PageTitle, never a hand-styled <h1>.
 * Exceptions are deliberate: the presenter screen is read from the back of a classroom, and the
 * print page is a document's title page, not a screen.
 */
const EXCEPTIONS = [
  "app/components/lessonMode/PresenterScreen.tsx",
  "app/routes/portfolio.$id.print.tsx",
];

describe("every h1 is a PageTitle", () => {
  const root = resolve(__dirname, "../..");
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const abs = resolve(dir, name);
      if (statSync(abs).isDirectory()) return walk(abs);
      return name.endsWith(".tsx") ? [abs] : [];
    });

  it("no file in app/ writes its own <h1>", () => {
    const offenders = walk(resolve(root, "app"))
      .map((abs) => relative(root, abs).replaceAll("\\", "/"))
      .filter((file) => file !== "app/components/ui.tsx" && !EXCEPTIONS.includes(file))
      .filter((file) => /<h1[\s>]/.test(readFileSync(resolve(root, file), "utf8")));
    expect(offenders).toEqual([]);
  });
});
