import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "vitest-axe";
import { Modal } from "~/components/Modal";

/**
 * The shared modal keeps Tab inside. A radio group is one tab stop, its checked radio (WAI-ARIA
 * radio group): "Nieuw ontwerp" opens on "Wat maak je?", so the trap must wrap to and from the
 * checked choice, not the first radio (ontwerp per vorm, deel 2, accessibility review).
 */
function Dialog() {
  return (
    <>
      <button type="button">Achter de dialoog</button>
      <Modal titleId="t" onClose={() => {}}>
        <h2 id="t">Nieuw</h2>
        <fieldset>
          <legend>Wat maak je?</legend>
          <label>
            <input type="radio" name="size" value="course" /> Een cursus
          </label>
          <label>
            <input type="radio" name="size" value="test" defaultChecked data-autofocus /> Een losse
            toets
          </label>
        </fieldset>
        <label>
          Naam <input name="name" />
        </label>
        <button type="submit">Aanmaken</button>
      </Modal>
    </>
  );
}

describe("Modal: Tab stays inside", () => {
  it("wraps from the last control to the checked radio, and back with Shift+Tab", async () => {
    const user = userEvent.setup();
    const { container } = render(<Dialog />);
    const checked = screen.getByRole("radio", { name: "Een losse toets" });
    const submit = screen.getByRole("button", { name: "Aanmaken" });
    expect(checked).toHaveFocus();

    await user.tab({ shift: true });
    expect(submit).toHaveFocus();
    await user.tab();
    expect(checked).toHaveFocus();
    expect((await axe(container)).violations).toEqual([]);
  });
});
