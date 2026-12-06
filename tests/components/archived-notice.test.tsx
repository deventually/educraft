import { describe, expect, it } from "vitest";
import type { ComponentType } from "react";
import { render, screen, within } from "@testing-library/react";
import { axe } from "vitest-axe";
import { createRoutesStub } from "react-router";
import CoursePage from "~/routes/courses.$id";
import { checkAlignment, coverageMatrix } from "~/lib/courses/alignment";
import { alignedCourse } from "../courses/fixtures";

const axeOpts = { rules: { "color-contrast": { enabled: false } } };
const Page = CoursePage as unknown as ComponentType<{ loaderData: unknown }>;

function renderPage(archived: { canRestore: boolean } | null) {
  const data = alignedCourse();
  const loaderData = {
    course: { id: "c1", name: "Statistiek 2024", contextProfileId: null, data },
    profiles: [],
    findings: checkAlignment(data),
    matrix: coverageMatrix(data),
    linkedWork: [],
    dossiers: [],
    archived,
  };
  const Stub = createRoutesStub([
    { path: "/courses/c1", Component: () => <Page loaderData={loaderData} /> },
  ]);
  return render(<Stub initialEntries={["/courses/c1"]} />);
}

const NOTICE = "Dit ontwerp staat in het archief";

// Seam: the design's page as rendered; the notice by its region name (design routes, part 4).
describe("an archived design's own page", () => {
  it("says it is archived, with a button to put it back", async () => {
    const { container } = renderPage({ canRestore: true });
    const notice = screen.getByRole("region", { name: NOTICE });
    expect(within(notice).getByText(/niet in je lijst, op Start of in de tools/)).toBeVisible();
    const button = within(notice).getByRole("button", { name: "Terugzetten" });
    expect(button.closest("form")?.querySelector("input[name=intent]")).toHaveValue("restore");
    expect((await axe(container, axeOpts)).violations).toEqual([]);
  });

  it("says so to an editor too, without the button", () => {
    renderPage({ canRestore: false });
    const notice = screen.getByRole("region", { name: NOTICE });
    expect(within(notice).queryByRole("button")).toBeNull();
  });

  it("says nothing about the archive for a design in use", () => {
    renderPage(null);
    expect(screen.queryByRole("region", { name: NOTICE })).toBeNull();
  });
});
