import { beforeEach, describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { db } from "../../../lib/db/database";
import type { Script } from "../../../lib/db/schema";
import { ScriptPicker } from "./ScriptPicker";

const timestamp = "2026-01-01T12:00:00.000Z";
const fullText =
  "you always know how to get me going here, are you ready for more of me? i want to make sure you only ask for things i actually enjoy, baby. tell me exactly what you have in mind and i will decide.";

describe("ScriptPicker", () => {
  beforeEach(async () => {
    await db.categories.clear();
  });

  it("shows the full script text as a hover title on a truncated result", async () => {
    const script: Script = {
      id: "scr_long",
      text: fullText,
      categoryId: null,
      tags: [],
      isFavorite: false,
      status: "active",
      sortOrder: 0,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    render(
      <ScriptPicker
        scripts={[script]}
        selected={null}
        onSelect={() => {}}
        label="Find the script used"
      />,
    );

    const row = (await screen.findByText(/you always know how to get me going/)).closest("li");
    expect(row).toHaveAttribute("title", fullText);
  });

  it("keeps the hover title on an already-used script", async () => {
    const script: Script = {
      id: "scr_used",
      text: fullText,
      categoryId: null,
      tags: [],
      isFavorite: false,
      status: "active",
      sortOrder: 0,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    render(
      <ScriptPicker
        scripts={[script]}
        selected={null}
        onSelect={() => {}}
        label="Find the script used"
        usedByScript={new Map([["scr_used", { fanName: "NightOwl", usedAt: timestamp }]])}
      />,
    );

    const row = (await screen.findByText(/you always know how to get me going/)).closest("li");
    expect(row).toHaveAttribute("title", fullText);
    expect(row?.querySelector("button")).toBeDisabled();
  });
});
