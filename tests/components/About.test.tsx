import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { axe } from "vitest-axe";
import { createRoutesStub } from "react-router";
import About from "~/routes/about";

function renderAbout() {
  // createRoutesStub does not inject the loaderData prop, so pass it via a
  // wrapper while keeping the stub's router context (useLocale → root loader).

  const Stub = createRoutesStub([{ path: "/", Component: () => <About /> }]);
  return render(<Stub initialEntries={["/"]} />);
}

describe("About / tools catalog", () => {
  it("lists no tools (the start page does)", () => {
    renderAbout();
    expect(screen.queryByText("Beschikbare tools")).toBeNull();
    expect(screen.queryByText("Voor docenten")).toBeNull();
    expect(screen.queryByText("Voor studenten")).toBeNull();
  });

  it("no longer shows phase or coming-soon labels", () => {
    renderAbout();
    expect(screen.queryByText(/MVP/)).toBeNull();
    expect(screen.queryByText("Binnenkort")).toBeNull();
  });

  it("underlines the licence link in running text (not by colour alone)", () => {
    renderAbout();
    expect(screen.getByRole("link", { name: /CC BY/ })).toHaveClass("underline");
  });

  it("leads with what LimeOnIt is, not with the book", () => {
    renderAbout();
    const intro = screen.getByRole("heading", { level: 1 }).nextElementSibling;
    expect(intro?.textContent).not.toMatch(/Pedagogical Promptbook/);
    expect(intro?.textContent).toMatch(/docenten/);
  });

  it("tells where LimeOnIt began, in its own section", () => {
    renderAbout();
    const section = screen.getByRole("region", { name: "Waar LimeOnIt begon" });
    expect(section.textContent).toMatch(/geïnspireerd/);
    expect(section.textContent).toMatch(/veel meer/);
  });

  it("keeps the full CC BY credit: title, editor, year, DOI link, licence link and changes", () => {
    renderAbout();
    const credit = screen.getByRole("region", { name: "Bronvermelding" });
    expect(credit.textContent).toMatch(/The Pedagogical Promptbook/);
    expect(credit.textContent).toMatch(/David Wiley/);
    expect(credit.textContent).toMatch(/2026/);
    expect(credit.textContent).toMatch(/vertaald en aangepast/);
    expect(screen.getByRole("link", { name: /10\.59668\/2340/ })).toHaveAttribute(
      "href",
      "https://doi.org/10.59668/2340",
    );
    expect(screen.getByRole("link", { name: /CC BY 4\.0/ })).toHaveAttribute(
      "href",
      "https://creativecommons.org/licenses/by/4.0/",
    );
  });

  it("has no a11y violations", async () => {
    const { container } = renderAbout();
    const results = await axe(container, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(results.violations).toEqual([]);
  });
});
