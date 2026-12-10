import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { db } from "../../../lib/db/database";
import { createFan } from "../../fans/services/fans-service";
import { createCategory, createScript } from "../services/scripts-service";
import { recordUsage } from "../../usage/services/usage-service";
import { ToastProvider } from "../../../components/ui/ToastProvider";
import { ScriptDetail } from "./ScriptDetail";

beforeEach(async () => {
  await Promise.all([
    db.usageEvents.clear(),
    db.scriptFanUses.clear(),
    db.scripts.clear(),
    db.categories.clear(),
    db.fans.clear(),
  ]);
});

describe("ScriptDetail", () => {
  it("copies the script without recording usage", async () => {
    const user = userEvent.setup();
    const script = await createScript({
      text: "Hey there, checking in.",
      categoryId: null,
      tags: [],
    });
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    render(
      <MemoryRouter>
        <ToastProvider>
          <ScriptDetail scriptId={script.id} onClearSelection={vi.fn()} />
        </ToastProvider>
      </MemoryRouter>,
    );

    await screen.findAllByText("Hey there, checking in.");
    const copyButtons = screen.getAllByRole("button", { name: "Copy script text" });
    expect(copyButtons).toHaveLength(1);
    expect(
      within(screen.getByLabelText("Script text")).getByRole("button", { name: "Copy script text" }),
    ).toBe(copyButtons[0]);
    await user.click(copyButtons[0]!);

    await waitFor(() => expect(writeText).toHaveBeenCalledWith("Hey there, checking in."));
    expect(await db.usageEvents.count()).toBe(0);
    expect(await screen.findByText("Message copied to clipboard.")).toBeInTheDocument();
    expect(screen.getByText("No history yet")).toBeInTheDocument();
  });

  it("shows only the message, category, and no generated title", async () => {
    const category = await createCategory({ name: "Opener" });
    const script = await createScript({
      text: "A single message with no alternate wording.",
      categoryId: category.id,
      tags: [],
    });

    render(
      <MemoryRouter>
        <ToastProvider>
          <ScriptDetail scriptId={script.id} onClearSelection={vi.fn()} />
        </ToastProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByText("Opener")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 2 })).not.toBeInTheDocument();
    expect(screen.queryByText(/^Updated /)).not.toBeInTheDocument();
    expect(screen.queryByText("Other versions")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Add version/ })).not.toBeInTheDocument();
  });

  it("shows clean fan names and searches fan usernames in the history popup", async () => {
    const user = userEvent.setup();
    const script = await createScript({
      text: "Hey there, checking in once.",
      categoryId: null,
      tags: [],
    });
    const nightOwl = await createFan({ displayName: "NightOwl", note: null });
    const moonFox = await createFan({ displayName: "MoonFox", note: null });

    await recordUsage({
      fan: { kind: "existing", fanId: nightOwl.id },
      usageType: "original",
      scriptId: script.id,
      text: "",
      note: null,
    });
    await recordUsage({
      fan: { kind: "existing", fanId: moonFox.id },
      usageType: "original",
      scriptId: script.id,
      text: "",
      note: null,
    });

    render(
      <MemoryRouter>
        <ToastProvider>
          <ScriptDetail scriptId={script.id} onClearSelection={vi.fn()} />
        </ToastProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByText("NightOwl")).toBeInTheDocument();
    expect(screen.getByText("MoonFox")).toBeInTheDocument();
    expect(
      screen.queryByRole("searchbox", { name: "Search fan username" }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Open history" }));

    const dialog = await screen.findByRole("dialog");
    const search = await within(dialog).findByRole("searchbox", {
      name: "Search fan username",
    });

    await user.type(search, "moon");
    expect(within(dialog).getByText("MoonFox")).toBeInTheDocument();
    expect(within(dialog).queryByText("NightOwl")).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: /MoonFox/ }));

    const historyList = within(dialog).getByRole("list", { name: "Fans in history" });
    expect(
      await within(historyList).findByText("Hey there, checking in once."),
    ).toBeInTheDocument();
  });
});
