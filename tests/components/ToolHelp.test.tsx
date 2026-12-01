import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRoutesStub } from "react-router";
import { useState } from "react";
import { axe } from "vitest-axe";
import { DynamicForm, defaultValuesFor, type FormValues } from "~/components/DynamicForm";
import { FormResultLayout } from "~/components/FormResultLayout";
import { ToolHeader } from "~/components/tool/ToolHeader";
import { HelpFrame, ToolHelpProvider } from "~/components/tool/ToolHelp";
import { getMessages } from "~/lib/i18n";
import { getToolBySlug } from "~/lib/registry";
import { toolHelpFor } from "~/lib/help/toolHelp";

// Stuk 3 of the new design: one button "Hoe werkt dit?" opens a panel beside the form with
// Stappen, Wel en niet and Onderbouwing. A step lights up the fields it is about, without
// taking the focus; a "?" by a field opens the panel at its step.

const t = getMessages("nl");

function renderTool(slug: string, { withResults = true } = {}) {
  const tool = getToolBySlug(slug)!;
  const help = toolHelpFor(tool, "nl");
  function Page() {
    const [values, setValues] = useState<FormValues>(defaultValuesFor(tool.inputs));
    const form = (
      <DynamicForm
        fields={tool.inputs}
        values={values}
        onChange={(name, v) => setValues((prev) => ({ ...prev, [name]: v }))}
      />
    );
    return (
      <ToolHelpProvider tool={tool} help={help} verbatim={[{ name: tool.name, text: "PROMPT" }]}>
        <ToolHeader tool={tool} locale="nl" t={t} />
        <HelpFrame>
          {withResults ? (
            <FormResultLayout form={form} canFold={false}>
              <p>Resultaat</p>
            </FormResultLayout>
          ) : (
            form
          )}
        </HelpFrame>
      </ToolHelpProvider>
    );
  }
  const Stub = createRoutesStub([{ path: "/", Component: Page }]);
  return { help, ...render(<Stub />) };
}

const openButton = () => screen.getByRole("button", { name: "Hoe werkt dit?" });
const panel = () => screen.getByRole("region", { name: "Hoe werkt dit?" });

describe("ToolHelp", () => {
  it("starts closed; the one button opens the panel with the steps", async () => {
    const user = userEvent.setup();
    const { container } = renderTool("stage-assessment");
    expect(openButton()).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("region", { name: "Hoe werkt dit?" })).toBeNull();

    await user.click(openButton());
    expect(openButton()).toHaveAttribute("aria-expanded", "true");
    expect(within(panel()).getByRole("button", { name: "Stappen" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(within(panel()).getByRole("button", { name: /Upload het document/ })).toBeVisible();
    expect((await axe(container)).violations).toEqual([]);
  });

  it("a step opens its explanation and lights up its field, while the focus stays on the step", async () => {
    const user = userEvent.setup();
    const { container } = renderTool("stage-assessment");
    await user.click(openButton());
    const step = within(panel()).getByRole("button", { name: /Geef eventueel een toelichting/ });

    await user.click(step);
    expect(step).toHaveAttribute("aria-expanded", "true");
    expect(step).toHaveFocus();
    const lit = container.querySelector('[data-help-field="submissionNotes"]')!;
    expect(lit).toHaveAttribute("data-help-lit", "true");
    // Not by colour alone: the step names the field it lit, for every reader.
    expect(
      within(panel()).getByText(/In het formulier: Toelichting bij deze inzending/),
    ).toBeVisible();
    expect(container.querySelectorAll('[data-help-lit="true"]')).toHaveLength(1);

    await user.click(step);
    expect(step).toHaveAttribute("aria-expanded", "false");
    expect(container.querySelectorAll('[data-help-lit="true"]')).toHaveLength(0);
    expect((await axe(container)).violations).toEqual([]);
  });

  it("opens a closed 'Meer' when a step lights up a field inside it", async () => {
    const user = userEvent.setup();
    const { container } = renderTool("stage-assessment");
    const more = screen.getByText("Meer").closest("details") as HTMLDetailsElement;
    expect(more.open).toBe(false);
    await user.click(openButton());
    await user.click(
      within(panel()).getByRole("button", { name: /Geef eventueel een toelichting/ }),
    );
    expect(more.open).toBe(true);
    expect(container.querySelector('[data-help-field="submissionNotes"]')).toBeVisible();
  });

  it("a '?' by a field opens the panel at that field's step and moves the focus there", async () => {
    const user = userEvent.setup();
    renderTool("stage-assessment");
    await user.click(screen.getByRole("button", { name: "Uitleg bij Te beoordelen document" }));
    const step = within(panel()).getByRole("button", { name: /Upload het document/ });
    expect(step).toHaveAttribute("aria-expanded", "true");
    expect(step).toHaveFocus();
  });

  it("shows Wel en niet and the Onderbouwing on their own tab", async () => {
    const user = userEvent.setup();
    const { container } = renderTool("stage-assessment");
    await user.click(openButton());
    await user.click(within(panel()).getByRole("button", { name: "Wel en niet" }));
    expect(within(panel()).getByRole("heading", { name: "Dit doet de tool" })).toBeVisible();
    expect(within(panel()).getByRole("heading", { name: "Dit doet de tool niet" })).toBeVisible();
    expect(within(panel()).getByText(/Een eindcijfer vaststellen/)).toBeVisible();
    expect(container.querySelectorAll('[data-help-lit="true"]')).toHaveLength(0);

    await user.click(within(panel()).getByRole("button", { name: "Onderbouwing" }));
    expect(within(panel()).getByText("Bron")).toBeVisible();
    await user.click(within(panel()).getByText("Bekijk de oorspronkelijke prompt"));
    expect(within(panel()).getByText("PROMPT")).toBeVisible();
    expect((await axe(container)).violations).toEqual([]);
  });

  it("closing hands the focus back to the button; the full help opens in a new tab", async () => {
    const user = userEvent.setup();
    renderTool("stage-assessment");
    await user.click(openButton());
    const full = within(panel()).getByRole("link", { name: /Hele helppagina/ });
    expect(full).toHaveAttribute("href", "/help/stage-assessment");
    expect(full).toHaveAttribute("target", "_blank");
    expect(full).toHaveAccessibleName(/opent in een nieuw tabblad/);

    await user.click(within(panel()).getByRole("button", { name: "Sluit de help" }));
    expect(screen.queryByRole("region", { name: "Hoe werkt dit?" })).toBeNull();
    expect(openButton()).toHaveFocus();
  });

  it("stands beside a workspace without a results column too (a chat's setup)", async () => {
    const user = userEvent.setup();
    const { container } = renderTool("mentorai", { withResults: false });
    await user.click(openButton());
    expect(panel()).toBeVisible();
    expect(screen.getAllByRole("region", { name: "Hoe werkt dit?" })).toHaveLength(1);
    expect((await axe(container)).violations).toEqual([]);
  });

  it("puts the panel only once when the workspace has a results column", async () => {
    const user = userEvent.setup();
    renderTool("arcs-reactor");
    await user.click(openButton());
    expect(screen.getAllByRole("region", { name: "Hoe werkt dit?" })).toHaveLength(1);
  });
});

describe("the full help page", () => {
  it("shows the same steps, without the field names that link them to the form", async () => {
    const { HelpContent } = await import("~/components/HelpContent");
    const { getToolHelpOverlay } = await import("~/lib/help/registry");
    const tool = getToolBySlug("stage-assessment")!;
    const Stub = createRoutesStub([
      {
        path: "/",
        Component: () => (
          <HelpContent tool={tool} overlay={getToolHelpOverlay(tool.id, "nl")} locale="nl" />
        ),
      },
    ]);
    const { container } = render(<Stub />);
    expect(screen.getByText(/Upload het document/)).toBeInTheDocument();
    expect(container.textContent).not.toContain("fields:");
  });
});
