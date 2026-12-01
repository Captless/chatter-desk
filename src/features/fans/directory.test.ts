import { describe, expect, it } from "vitest";
import type { Fan, UsageEvent } from "../../lib/db/schema";
import { buildFanDirectory } from "./directory";

const timestamp = "2026-01-01T12:00:00.000Z";

function makeFan(overrides: Partial<Fan> & Pick<Fan, "id" | "displayName">): Fan {
  return {
    note: null,
    status: "active",
    createdAt: timestamp,
    updatedAt: timestamp,
    ...overrides,
  };
}

function makeEvent(fanId: string, usedAt: string, id: string): UsageEvent {
  return {
    id,
    fanId,
    scriptId: null,
    categoryId: null,
    categoryName: null,
    usageType: "custom",
    textSnapshot: "Hello",
    usedAt,
    note: null,
  };
}

const nightOwl = makeFan({ id: "f1", displayName: "NightOwl" });
const archivedFan = makeFan({
  id: "f2",
  displayName: "Old Friend",
  status: "archived",
});
const privateNoteFan = makeFan({
  id: "f3",
  displayName: "BlueJay",
  note: "secret detail",
});

const events = [
  makeEvent("f1", "2026-02-01T10:00:00.000Z", "e1"),
  makeEvent("f1", "2026-03-01T10:00:00.000Z", "e2"),
  makeEvent("f2", "2026-01-15T10:00:00.000Z", "e3"),
  makeEvent("f3", "2026-03-05T10:00:00.000Z", "e4"),
];

describe("buildFanDirectory", () => {
  it("defaults to active fans, alphabetized, with usage counts", () => {
    const result = buildFanDirectory([nightOwl, archivedFan, privateNoteFan], events, {
      query: "",
      showArchived: false,
    });

    expect(result.map((item) => item.fan.id)).toEqual(["f3", "f1"]);
    const night = result.find((item) => item.fan.id === "f1");
    expect(night?.usageCount).toBe(2);
    expect(night?.lastUsedAt).toBe("2026-03-01T10:00:00.000Z");
  });

  it("shows archived fans only in archive view", () => {
    const result = buildFanDirectory([nightOwl, archivedFan], events, {
      query: "",
      showArchived: true,
    });
    expect(result.map((item) => item.fan.id)).toEqual(["f2"]);
  });

  it("matches aliases case-insensitively and ignores surrounding whitespace", () => {
    const result = buildFanDirectory([nightOwl, privateNoteFan], events, {
      query: "  nightOWL ",
      showArchived: false,
    });
    expect(result.map((item) => item.fan.id)).toEqual(["f1"]);
  });

  it("does not search fan notes", () => {
    const result = buildFanDirectory([nightOwl, privateNoteFan], events, {
      query: "secret",
      showArchived: false,
    });
    expect(result).toHaveLength(0);
  });

  it("reports zero recorded usage without inventing data", () => {
    const fresh = makeFan({ id: "f4", displayName: "New Fan" });
    const result = buildFanDirectory([fresh], [], { query: "", showArchived: false });
    expect(result[0]?.usageCount).toBe(0);
    expect(result[0]?.lastUsedAt).toBeNull();
  });
});
