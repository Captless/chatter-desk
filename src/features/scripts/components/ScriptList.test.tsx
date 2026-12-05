import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import type { Category, Script } from "../../../lib/db/schema";
import type { ScriptListItem } from "../library";
import { ToastProvider } from "../../../components/ui/ToastProvider";
import { ScriptList } from "./ScriptList";

const timestamp = "2026-01-01T12:00:00.000Z";

function category(id: string, name: string, sortOrder: number): Category {
  return { id, name, sortOrder, status: "active", createdAt: timestamp, updatedAt: timestamp };
}

function script(id: string, text: string, group: Category | null): Script {
  return {
    id,
    text,
    categoryId: group?.id ?? null,
    subcategory: null,
    tags: [],
    isFavorite: false,
    status: "active",
    sortOrder: 0,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

function item(id: string, text: string, group: Category | null): ScriptListItem {
  return { script: script(id, text, group), category: group };
}

describe("ScriptList", () => {
  it("groups scripts by category with uncategorized last", () => {
    const welcome = category("cat_welcome", "Welcome", 0);
    const sexting = category("cat_sexting", "Sexting", 1);

    render(
      <ToastProvider>
        <ScriptList
          items={[
            item("s1", "Loose script", null),
            item("s2", "Sext one", sexting),
            item("s3", "Welcome one", welcome),
            item("s4", "Sext two", sexting),
          ]}
          isLoading={false}
          emptyState={null}
        />
      </ToastProvider>,
    );

    const headings = screen.getAllByRole("heading", { level: 3 });
    const labels = headings.map((heading) =>
      (heading.textContent ?? "").replace(/\d+$/, "").trim(),
    );
    expect(labels).toEqual(["Welcome", "Sexting", "No category"]);
    expect(screen.getByText("Sext one")).toBeInTheDocument();
    expect(screen.getByText("Sext two")).toBeInTheDocument();
  });
});
