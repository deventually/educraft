import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { axe } from "vitest-axe";
import { Badge, Button, Card, Input } from "~/components/ui";
import { menuLinkClass, navLinkClass } from "~/components/shell/nav";

/**
 * The shared building blocks in the "Helder" style (new design, 2026-12-01): pill buttons
 * with ink as the primary action, large soft cards, pill chips, rounded fields, and a main
 * menu that is one pill where the current item is a white chip.
 */
describe("Helder building blocks", () => {
  it("draws the primary button in ink, as a pill", () => {
    render(<Button>Maak</Button>);
    const button = screen.getByRole("button", { name: "Maak" });
    expect(button.className).toContain("bg-slate-900");
    expect(button.className).toContain("rounded-full");
  });

  it("draws the secondary button as an outlined pill", () => {
    render(<Button variant="secondary">Annuleer</Button>);
    const button = screen.getByRole("button", { name: "Annuleer" });
    expect(button.className).toContain("rounded-full");
    expect(button.className).toContain("border-slate-300");
  });

  it("rounds cards and fields softly", () => {
    const { container } = render(
      <Card>
        <label htmlFor="f">Naam</label>
        <Input id="f" />
      </Card>,
    );
    expect((container.firstChild as HTMLElement).className).toContain("rounded-[22px]");
    expect(screen.getByLabelText("Naam").className).toContain("rounded-[14px]");
    // The edge is the only thing that marks a field: it needs 3:1 (WCAG 1.4.11).
    expect(screen.getByLabelText("Naam").className).toContain("border-slate-400");
  });

  it("draws a badge as a quiet pill without a border", () => {
    render(<Badge>Formulier</Badge>);
    const badge = screen.getByText("Formulier");
    expect(badge.className).toContain("rounded-full");
    expect(badge.className).toContain("bg-slate-100");
    expect(badge.className).not.toContain("border");
  });

  it("marks the current menu item as a white chip in the menu pill", () => {
    expect(navLinkClass(true)).toContain("bg-white");
    expect(navLinkClass(true)).toContain("rounded-full");
    expect(navLinkClass(false)).toContain("rounded-full");
    expect(navLinkClass(false)).not.toContain("bg-white");
  });

  it("marks the current link in a white menu panel with a soft fill, not a white chip", () => {
    expect(menuLinkClass(true)).toContain("bg-slate-100");
    expect(menuLinkClass(true)).not.toContain("bg-white");
    expect(menuLinkClass(false)).toContain("hover:bg-slate-100");
  });

  it("has no axe violations", async () => {
    const { container } = render(
      <Card>
        <Button>Maak</Button>
        <Badge>Formulier</Badge>
      </Card>,
    );
    expect((await axe(container)).violations).toEqual([]);
  });
});
