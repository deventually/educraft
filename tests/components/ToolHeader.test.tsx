import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRoutesStub } from "react-router";
import { axe } from "vitest-axe";
import { ToolHeader } from "~/components/tool/ToolHeader";
import { HelpFrame, ToolHelpProvider } from "~/components/tool/ToolHelp";
import { getMessages } from "~/lib/i18n";
import { loc } from "~/lib/i18n/localized";
import { getToolBySlug } from "~/lib/registry";
import { toolHelpFor } from "~/lib/help/toolHelp";

const t = getMessages("nl");

function show(slug: string) {
  const tool = getToolBySlug(slug)!;
  const Stub = createRoutesStub([
    {
      path: "/",
      Component: () => (
        <ToolHelpProvider tool={tool} help={toolHelpFor(tool, "nl")} verbatim={[]}>
          <ToolHeader tool={tool} locale="nl" t={t} />
          <HelpFrame>
            <p>Werkruimte</p>
          </HelpFrame>
        </ToolHelpProvider>
      ),
    },
  ]);
  const view = render(<Stub />);
  return { tool, tagline: loc(tool.tagline, "nl"), ...view };
}

describe("ToolHeader", () => {
  it("keeps a chat tool's header to one slim bar: the tagline waits in the help panel", async () => {
    const user = userEvent.setup();
    const { tool, tagline, container } = show("mentorai");

    expect(screen.getByRole("heading", { level: 1, name: loc(tool.name, "nl") })).toBeVisible();
    expect(screen.queryByText(tagline)).toBeNull();

    await user.click(screen.getByRole("button", { name: "Hoe werkt dit?" }));
    const panel = screen.getByRole("region", { name: "Hoe werkt dit?" });
    expect(within(panel).getByText(tagline)).toBeVisible();
    expect((await axe(container)).violations).toEqual([]);
  });

  it("shows the tagline straight away for a form tool, which has room for it", async () => {
    const { tagline, container } = show("arcs-reactor");

    expect(screen.getByText(tagline)).toBeVisible();
    expect((await axe(container)).violations).toEqual([]);
  });

  it("has one help button, and no separate 'Onderbouwing & bron' any more", () => {
    show("arcs-reactor");
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.queryByRole("button", { name: /Onderbouwing & bron/ })).toBeNull();
  });
});
