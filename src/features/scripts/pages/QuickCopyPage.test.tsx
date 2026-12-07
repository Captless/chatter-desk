import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import type { Category, Script } from "../../../lib/db/schema";
import { db } from "../../../lib/db/database";
import { ToastProvider } from "../../../components/ui/ToastProvider";
import { QuickCopyPage } from "./QuickCopyPage";

const timestamp = "2026-01-01T12:00:00.000Z";

function makeCategory(id: string, name: string, sortOrder: number): Category {
  return {
    id,
    name,
    sortOrder,
    status: "active",
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

function makeScript(
  id: string,
  text: string,
  categoryId: string | null,
  isFavorite = false,
  tags: string[] = [],
): Script {
  return {
    id,
    text,
    categoryId,
    tags,
    isFavorite,
    status: "active",
    sortOrder: 0,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

function renderPage() {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <QuickCopyPage />
      </ToastProvider>
    </MemoryRouter>,
  );
}

function copyButtons() {
  return screen.queryAllByRole("button", { name: /^Copy / });
}

describe("QuickCopyPage filters", () => {
  beforeEach(async () => {
    await Promise.all([db.categories.clear(), db.scripts.clear()]);
    await db.categories.bulkAdd([
      makeCategory("cat_warm", "Warm", 0),
      makeCategory("cat_cold", "Cold", 1),
    ]);
    await db.scripts.bulkAdd([
      makeScript("s1", "Warm opener", "cat_warm"),
      makeScript("s2", "Cold opener", "cat_cold"),
      makeScript("s3", "Favorite message", null, true),
      makeScript("s4", "Uncategorized", null),
    ]);
  });

  it("filters by a category chip", async () => {
    const user = userEvent.setup();
    renderPage();

    await waitFor(() => expect(copyButtons()).toHaveLength(4));
    await user.click(await screen.findByRole("button", { name: "Warm" }));

    await waitFor(() => expect(copyButtons()).toHaveLength(1));
    expect(screen.getByText("Warm opener")).toBeInTheDocument();
  });

  it("filters favorites with a chip", async () => {
    const user = userEvent.setup();
    renderPage();

    await waitFor(() => expect(copyButtons()).toHaveLength(4));
    await user.click(screen.getByRole("button", { name: "Favorites" }));

    await waitFor(() => expect(copyButtons()).toHaveLength(1));
    expect(screen.getByText("Favorite message")).toBeInTheDocument();
  });

  it("filters uncategorized scripts with a chip", async () => {
    const user = userEvent.setup();
    renderPage();

    await waitFor(() => expect(copyButtons()).toHaveLength(4));
    await user.click(screen.getByRole("button", { name: "No category" }));

    await waitFor(() => expect(copyButtons()).toHaveLength(2));
    expect(screen.getByText("Favorite message")).toBeInTheDocument();
    expect(screen.getByText("Uncategorized")).toBeInTheDocument();
  });

  it("groups scripts under category headings", async () => {
    renderPage();

    await waitFor(() => expect(copyButtons()).toHaveLength(4));

    const headings = screen.getAllByRole("heading", { level: 2 });
    const labels = headings.map((heading) =>
      (heading.textContent ?? "").replace(/\d+$/, "").trim(),
    );
    expect(labels).toEqual(["Warm", "Cold", "No category"]);
  });

  it("returns to all scripts with the All chip", async () => {
    const user = userEvent.setup();
    renderPage();

    await waitFor(() => expect(copyButtons()).toHaveLength(4));
    await user.click(screen.getByRole("button", { name: "Cold" }));
    await waitFor(() => expect(copyButtons()).toHaveLength(1));

    await user.click(screen.getByRole("button", { name: "All" }));
    await waitFor(() => expect(copyButtons()).toHaveLength(4));
  });

  it("shows the category heading plus tag and favorite labels on rows", async () => {
    await db.scripts.clear();
    await db.scripts.add(
      makeScript("s5", "Tagged message", "cat_warm", true, ["first", "second"]),
    );
    renderPage();

    const row = await screen.findByRole("button", { name: /^Copy Tagged message/ });
    expect(screen.getByRole("heading", { level: 2, name: /Warm/ })).toBeInTheDocument();
    expect(within(row).getByText("first")).toBeInTheDocument();
    expect(within(row).getByText("second")).toBeInTheDocument();
    expect(within(row).getByLabelText("Favorite")).toBeInTheDocument();
  });

  it("shows the full text of a long script on its row", async () => {
    const tail = "the final words of a very long message";
    const longText = `${"Long message ".repeat(40)}${tail}`;
    await db.scripts.clear();
    await db.scripts.add(makeScript("s6", longText, "cat_warm"));
    renderPage();

    const row = await screen.findByRole("button", { name: /^Copy Long message/ });
    expect(within(row).getByText(longText)).toBeInTheDocument();
  });

  it("uses the shared copy toast message", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    renderPage();
    const row = await screen.findByRole("button", { name: /^Copy Warm opener/ });
    await user.click(row);

    await waitFor(() => expect(writeText).toHaveBeenCalledWith("Warm opener"));
    expect(await screen.findByText("Message copied to clipboard.")).toBeInTheDocument();
  });

  it("scrolls category chips horizontally with the wheel", async () => {
    renderPage();
    const filters = await screen.findByRole("group", { name: "Filter scripts" });

    Object.defineProperty(filters, "scrollWidth", { configurable: true, value: 600 });
    Object.defineProperty(filters, "clientWidth", { configurable: true, value: 200 });
    filters.scrollLeft = 0;

    const event = new Event("wheel", { bubbles: true, cancelable: true }) as WheelEvent;
    Object.defineProperty(event, "deltaY", { value: 100 });
    Object.defineProperty(event, "deltaX", { value: 0 });
    const preventDefault = vi.spyOn(event, "preventDefault");

    filters.dispatchEvent(event);

    expect(preventDefault).toHaveBeenCalled();
    expect(filters.scrollLeft).toBe(100);
  });
});
