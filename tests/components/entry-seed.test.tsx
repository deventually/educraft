import { describe, expect, it, beforeEach } from "vitest";
import { useState } from "react";
import { render, screen } from "@testing-library/react";
import { z } from "zod";
import { EntrySeed, useEntryMemory } from "~/lib/hooks/useEntryMemory";
import { writeEntry } from "~/lib/history/entryMemory";

// Going on from "Mijn werk": the tool page hands its workspace a seed. It fills an entry that
// holds nothing yet; what Back and Forward kept for the entry still wins.

const Schema = z.object({ text: z.string() });

function View({ memoryKey }: { memoryKey: string }) {
  const [text, setText] = useState("leeg");
  useEntryMemory(memoryKey, Schema, { text }, (m) => setText(m.text));
  return <p>{text}</p>;
}

describe("EntrySeed", () => {
  beforeEach(() => sessionStorage.clear());

  it("fills a new entry with the seed", async () => {
    render(
      <EntrySeed memoryKey="k1" data={{ text: "hervat" }}>
        <View memoryKey="k1" />
      </EntrySeed>,
    );
    expect(await screen.findByText("hervat")).toBeInTheDocument();
  });

  it("lets what the entry already kept win over the seed", async () => {
    writeEntry("k2", JSON.stringify({ text: "bewaard" }));
    render(
      <EntrySeed memoryKey="k2" data={{ text: "hervat" }}>
        <View memoryKey="k2" />
      </EntrySeed>,
    );
    expect(await screen.findByText("bewaard")).toBeInTheDocument();
  });

  it("does nothing for another entry", async () => {
    render(
      <EntrySeed memoryKey="other" data={{ text: "hervat" }}>
        <View memoryKey="k3" />
      </EntrySeed>,
    );
    expect(await screen.findByText("leeg")).toBeInTheDocument();
  });
});
