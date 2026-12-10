import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { db } from "../../../lib/db/database";
import { ToastProvider } from "../../../components/ui/ToastProvider";
import { FlowDetail } from "./FlowDetail";

const timestamp = "2026-01-01T12:00:00.000Z";

describe("FlowDetail step card", () => {
  beforeEach(async () => {
    await Promise.all([
      db.flows.clear(),
      db.flowSteps.clear(),
      db.scripts.clear(),
      db.categories.clear(),
      db.fans.clear(),
      db.usageEvents.clear(),
      db.scriptFanUses.clear(),
    ]);

    await db.scripts.add({
      id: "scr_step",
      text: "Step message",
      categoryId: null,
      tags: [],
      isFavorite: false,
      status: "active",
      sortOrder: 0,
      createdAt: timestamp,
      updatedAt: timestamp,
    });
    await db.flows.add({
      id: "flw_test",
      name: "Test flow",
      description: null,
      status: "active",
      createdAt: timestamp,
      updatedAt: timestamp,
    });
    await db.flowSteps.add({
      id: "stp_test",
      flowId: "flw_test",
      order: 0,
      scriptId: "scr_step",
      instruction: "Wait for reply",
    });
  });

  it("shows a simple step with one script text, plain instruction, and a Copy button", async () => {
    render(
      <ToastProvider>
        <FlowDetail flowId="flw_test" onClearSelection={() => {}} />
      </ToastProvider>,
    );

    expect(await screen.findByText("Step message")).toBeInTheDocument();
    expect(screen.getAllByText("Step message")).toHaveLength(1);
    expect(screen.getByText("Wait for reply")).toBeInTheDocument();
    expect(screen.queryByText("Instruction attached")).not.toBeInTheDocument();
    expect(screen.queryByText("Open script")).not.toBeInTheDocument();

    const copy = screen.getByRole("button", { name: "Copy step 1 text" });
    expect(copy).toHaveTextContent(/^Copy$/);

    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    await user.click(copy);

    await waitFor(() => expect(writeText).toHaveBeenCalledWith("Step message"));
    expect(await screen.findByText("Message copied to clipboard.")).toBeInTheDocument();
  });
});
