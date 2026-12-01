import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router-dom";
import type { Category, Script } from "../../../lib/db/schema";
import type * as ScriptsService from "../services/scripts-service";
import { ToastProvider } from "../../../components/ui/ToastProvider";
import { CategoryOverview } from "./CategoryOverview";

const serviceMocks = vi.hoisted(() => ({
  reorderScripts: vi.fn(),
  setScriptArchived: vi.fn(),
  setScriptFavorite: vi.fn(),
}));

vi.mock("../services/scripts-service", async (importOriginal) => {
  const actual = await importOriginal<typeof ScriptsService>();
  return { ...actual, ...serviceMocks };
});

const timestamp = "2026-01-01T12:00:00.000Z";

const category: Category = {
  id: "cat_opener",
  name: "Opener",
  sortOrder: 0,
  status: "active",
  createdAt: timestamp,
  updatedAt: timestamp,
};

function makeScript(
  id: string,
  text: string,
  subcategory: string | null,
  sortOrder: number,
): Script {
  return {
    id,
    text,
    categoryId: category.id,
    subcategory,
    tags: [],
    isFavorite: false,
    status: "active",
    sortOrder,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

const shortScript = { ...makeScript("scr_1", "Short message", "1st", 0), tags: ["warm"] };
const longText =
  "This is a deliberately long script message that remains fully visible in the category workspace card.";
const longScript = makeScript("scr_2", longText, null, 1);

const items = [
  { script: shortScript, category },
  { script: longScript, category },
];

function LocationProbe() {
  const location = useLocation();
  return <span data-testid="location">{`${location.pathname}${location.search}`}</span>;
}

function renderOverview() {
  return render(
    <MemoryRouter initialEntries={["/scripts?category=cat_opener"]}>
      <ToastProvider>
        <CategoryOverview
          categoryId={category.id}
          categoryName={category.name}
          items={items}
          isLoading={false}
          query=""
          showArchived={false}
        />
        <LocationProbe />
      </ToastProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  serviceMocks.reorderScripts.mockResolvedValue(undefined);
  serviceMocks.setScriptArchived.mockResolvedValue(undefined);
  serviceMocks.setScriptFavorite.mockResolvedValue(undefined);
});

describe("CategoryOverview", () => {
  it("shows the card count and no duplicate category heading", () => {
    renderOverview();

    expect(screen.getByText("2 scripts")).toBeInTheDocument();
    expect(screen.getByText("warm")).toBeInTheDocument();
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("keeps badges and actions visible together without an expansion control", () => {
    renderOverview();

    const row = screen.getByText("Short message").closest("li") as HTMLElement;
    expect(within(row).getByText("1st")).toBeInTheDocument();
    expect(within(row).getByText("warm")).toBeInTheDocument();

    for (const name of ["Record usage", "Edit", "Favorite", "Archive", "History"]) {
      expect(within(row).getByRole("button", { name })).toBeInTheDocument();
    }

    expect(
      within(row).queryByRole("button", { name: "Show more" }),
    ).not.toBeInTheDocument();
    expect(
      within(row).queryByRole("button", { name: "Show less" }),
    ).not.toBeInTheDocument();
  });

  it("does not navigate or expand when the message is clicked", async () => {
    const user = userEvent.setup();
    renderOverview();

    const row = screen.getByText(longText).closest("li");
    await user.click(screen.getByText(longText));

    expect(screen.getByTestId("location")).toHaveTextContent(
      "/scripts?category=cat_opener",
    );
    expect(
      within(row as HTMLElement).queryByRole("button", { name: "Show less" }),
    ).not.toBeInTheDocument();
  });

  it("copies the full text", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    renderOverview();

    const row = screen.getByText("Short message").closest("li");
    await user.click(within(row as HTMLElement).getByRole("button", { name: /^Copy/ }));

    await waitFor(() => expect(writeText).toHaveBeenCalledWith("Short message"));
    expect(await screen.findByText("Message copied to clipboard.")).toBeInTheDocument();
  });

  it("favorites and archives without opening the script detail", async () => {
    const user = userEvent.setup();
    renderOverview();

    const row = screen.getByText("Short message").closest("li");
    await user.click(within(row as HTMLElement).getByRole("button", { name: "Favorite" }));
    await waitFor(() =>
      expect(serviceMocks.setScriptFavorite).toHaveBeenCalledWith(shortScript.id, true),
    );

    await user.click(within(row as HTMLElement).getByRole("button", { name: "Archive" }));
    await waitFor(() =>
      expect(serviceMocks.setScriptArchived).toHaveBeenCalledWith(shortScript.id, true),
    );

    expect(screen.getByTestId("location")).toHaveTextContent(
      "/scripts?category=cat_opener",
    );
  });

  it("enables drag ordering and saves the new order on drop", async () => {
    const user = userEvent.setup();
    renderOverview();

    await user.click(screen.getByRole("button", { name: "Edit order" }));
    expect(screen.getByRole("button", { name: "Done" })).toBeInTheDocument();

    const shortRow = screen.getByText("Short message").closest("li");
    const longRow = screen.getByText(longText).closest("li");
    expect((shortRow as HTMLElement).draggable).toBe(true);

    const dataTransfer = {
      effectAllowed: "",
      dropEffect: "",
      setData: vi.fn(),
      getData: vi.fn(),
    };

    fireEvent.dragStart(longRow as HTMLElement, { dataTransfer });
    fireEvent.dragOver(shortRow as HTMLElement, { dataTransfer, clientY: 0 });
    fireEvent.drop(shortRow as HTMLElement, { dataTransfer, clientY: 0 });

    await waitFor(() =>
      expect(serviceMocks.reorderScripts).toHaveBeenCalledWith(category.id, [
        longScript.id,
        shortScript.id,
      ]),
    );
  });

  it("moves the focused card with Alt+ArrowDown in edit mode", async () => {
    const user = userEvent.setup();
    renderOverview();

    await user.click(screen.getByRole("button", { name: "Edit order" }));

    const shortRow = screen.getByText("Short message").closest("li");
    fireEvent.keyDown(shortRow as HTMLElement, { key: "ArrowDown", altKey: true });

    await waitFor(() =>
      expect(serviceMocks.reorderScripts).toHaveBeenCalledWith(category.id, [
        longScript.id,
        shortScript.id,
      ]),
    );
  });
});
