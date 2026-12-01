import { describe, expect, it } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import type { Category, Script } from "../../../lib/db/schema";
import { db } from "../../../lib/db/database";
import { ToastProvider } from "../../../components/ui/ToastProvider";
import { createScript } from "../services/scripts-service";
import { ScriptList } from "./ScriptList";

const timestamp = "2026-01-01T12:00:00.000Z";

function makeScript(overrides: Partial<Script> & Pick<Script, "id" | "text">): Script {
  return {
    categoryId: "cat_flow",
    subcategory: null,
    tags: [],
    isFavorite: false,
    status: "active",
    sortOrder: 0,
    createdAt: timestamp,
    updatedAt: timestamp,
    ...overrides,
  };
}

function makeCategory(id: string, name: string): Category {
  return {
    id,
    name,
    sortOrder: 0,
    status: "active",
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

describe("ScriptList", () => {
  it("keeps category, subcategory, and tags visible without an expansion control", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ToastProvider>
          <ScriptList
            items={[
              {
                script: makeScript({
                  id: "s1",
                  text: "Script 2",
                  subcategory: "1st",
                  tags: ["warm"],
                }),
                category: makeCategory("cat_flow", "Follow-up"),
              },
            ]}
            isLoading={false}
            emptyState={null}
          />
        </ToastProvider>
      </MemoryRouter>,
    );

    const message = screen.getByText("Script 2");
    const row = message.closest("li") as HTMLElement;

    expect(within(row).getByText("Follow-up")).toBeInTheDocument();
    expect(within(row).getByText("1st")).toBeInTheDocument();
    expect(within(row).getByText("warm")).toBeInTheDocument();
    expect(within(row).getByRole("button", { name: /^Copy/ })).toBeInTheDocument();
    expect(
      within(row).queryByRole("button", { name: "Show more" }),
    ).not.toBeInTheDocument();
    expect(
      within(row).queryByRole("button", { name: "Show less" }),
    ).not.toBeInTheDocument();

    await user.click(message);

    expect(within(row).getByText("1st")).toBeInTheDocument();
    expect(within(row).getByText("warm")).toBeInTheDocument();
  });

  it("keeps every action visible on the badge row without expanding", () => {
    render(
      <MemoryRouter>
        <ToastProvider>
          <ScriptList
            items={[
              {
                script: makeScript({ id: "s1", text: "Script 2", subcategory: "1st" }),
                category: makeCategory("cat_flow", "Follow-up"),
              },
            ]}
            isLoading={false}
            emptyState={null}
          />
        </ToastProvider>
      </MemoryRouter>,
    );

    const row = screen.getByText("Script 2").closest("li") as HTMLElement;
    for (const name of [
      "Record usage",
      "Edit",
      "Favorite",
      "Archive",
      "History",
      "Delete",
    ]) {
      expect(within(row).getByRole("button", { name })).toBeInTheDocument();
    }
    expect(
      within(row).queryByRole("button", { name: "Show more" }),
    ).not.toBeInTheDocument();
  });

  it("keeps the archived badge without a category", () => {
    render(
      <MemoryRouter>
        <ToastProvider>
          <ScriptList
            items={[
              {
                script: makeScript({
                  id: "s1",
                  text: "Old message",
                  categoryId: null,
                  status: "archived",
                }),
                category: null,
              },
            ]}
            isLoading={false}
            emptyState={null}
          />
        </ToastProvider>
      </MemoryRouter>,
    );

    expect(screen.getByText("Old message")).toBeInTheDocument();
    expect(screen.getByText("Archived")).toBeInTheDocument();
    expect(screen.queryByText("Follow-up")).not.toBeInTheDocument();
  });

  it("shows Copy and actions on every card without a shared expansion state", () => {
    render(
      <MemoryRouter>
        <ToastProvider>
          <ScriptList
            items={[
              {
                script: makeScript({
                  id: "s1",
                  text: "First script",
                  subcategory: "1st",
                }),
                category: makeCategory("cat_flow", "Follow-up"),
              },
              {
                script: makeScript({
                  id: "s2",
                  text: "Second script with enough text to stay readable.",
                  subcategory: "2nd",
                }),
                category: makeCategory("cat_flow", "Follow-up"),
              },
            ]}
            isLoading={false}
            emptyState={null}
          />
        </ToastProvider>
      </MemoryRouter>,
    );

    const firstRow = screen.getByText("First script").closest("li") as HTMLElement;
    const secondRow = screen
      .getByText(/Second script with enough text/)
      .closest("li") as HTMLElement;

    for (const row of [firstRow, secondRow]) {
      expect(within(row).getByRole("button", { name: /^Copy/ })).toBeInTheDocument();
      expect(within(row).getByRole("button", { name: "Favorite" })).toBeInTheDocument();
      expect(
        within(row).queryByRole("button", { name: "Show more" }),
      ).not.toBeInTheDocument();
    }
  });

  it("deletes a script after confirming and keeps it on cancel", async () => {
    const user = userEvent.setup();
    const created = await createScript({
      text: "Doomed script",
      categoryId: null,
      subcategory: null,
      tags: [],
    });

    render(
      <MemoryRouter>
        <ToastProvider>
          <ScriptList
            items={[{ script: created, category: null }]}
            isLoading={false}
            emptyState={null}
          />
        </ToastProvider>
      </MemoryRouter>,
    );

    const row = screen.getByText("Doomed script").closest("li") as HTMLElement;
    await user.click(within(row).getByRole("button", { name: "Delete" }));

    const confirmDialog = screen
      .getByText("Delete this script?")
      .closest("dialog") as HTMLDialogElement;
    expect(confirmDialog.open).toBe(true);

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => {
      expect(confirmDialog.open).toBe(false);
    });
    expect(await db.scripts.get(created.id)).toBeDefined();

    await user.click(within(row).getByRole("button", { name: "Delete" }));
    await user.click(screen.getByRole("button", { name: "Delete script" }));

    await waitFor(async () => {
      expect(await db.scripts.get(created.id)).toBeUndefined();
    });
    await waitFor(() => {
      expect(confirmDialog.open).toBe(false);
    });
  });
});
