import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { db } from "../../../lib/db/database";
import { ToastProvider } from "../../../components/ui/ToastProvider";
import { FanDetail } from "./FanDetail";

const timestamp = "2026-01-01T12:00:00.000Z";

describe("FanDetail delete", () => {
  beforeEach(async () => {
    await Promise.all([db.fans.clear(), db.usageEvents.clear(), db.scriptFanUses.clear()]);
    await db.fans.add({
      id: "fan_test",
      displayName: "NightOwl",
      note: null,
      status: "active",
      createdAt: timestamp,
      updatedAt: timestamp,
    });
  });

  it("asks for confirmation, then deletes the fan", async () => {
    const user = userEvent.setup();
    const onClearSelection = vi.fn();
    render(
      <ToastProvider>
        <FanDetail fanId="fan_test" onClearSelection={onClearSelection} />
      </ToastProvider>,
    );

    await user.click(await screen.findByRole("button", { name: "Delete fan" }));
    const dialog = screen.getByText("Delete this fan?").closest("dialog");
    expect(dialog).not.toBeNull();
    await user.click(within(dialog as HTMLElement).getByRole("button", { name: "Delete fan" }));

    await waitFor(async () => expect(await db.fans.get("fan_test")).toBeUndefined());
    expect(onClearSelection).toHaveBeenCalled();
  });

  it("keeps the fan when the deletion is cancelled", async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <FanDetail fanId="fan_test" onClearSelection={() => {}} />
      </ToastProvider>,
    );

    await user.click(await screen.findByRole("button", { name: "Delete fan" }));
    const dialog = screen.getByText("Delete this fan?").closest("dialog");
    await user.click(within(dialog as HTMLElement).getByRole("button", { name: "Cancel" }));

    expect(await db.fans.get("fan_test")).toBeTruthy();
  });
});
