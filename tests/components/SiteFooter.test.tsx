import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { axe } from "vitest-axe";
import { createRoutesStub } from "react-router";
import { SiteFooter } from "~/components/shell/SiteFooter";
import { getMessages } from "~/lib/i18n";

function renderFooter(locale: "nl" | "en" = "nl") {
  const t = getMessages(locale);
  const Stub = createRoutesStub([
    { path: "/", Component: () => <SiteFooter t={t} portfolio courses /> },
  ]);
  return render(<Stub initialEntries={["/"]} />);
}

describe("SiteFooter", () => {
  it("no longer credits the book in the bottom bar (the About page does)", () => {
    const { container } = renderFooter();
    expect(container.textContent).not.toMatch(/Pedagogical Promptbook/);
    expect(screen.queryByRole("link", { name: /CC BY/ })).toBeNull();
  });

  it("keeps the credit findable: a link to the About page", () => {
    renderFooter();
    expect(screen.getByRole("link", { name: "Over LimeOnIt" })).toHaveAttribute("href", "/about");
  });

  it("has no a11y violations", async () => {
    const { container } = renderFooter("en");
    const results = await axe(container, { rules: { "color-contrast": { enabled: false } } });
    expect(results.violations).toEqual([]);
  });
});
