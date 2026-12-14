import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { BackupFile } from "../services/backup-service";
import { fetchTransfer } from "../services/transfer-service";
import { TransferReceiveDialog } from "./TransferReceiveDialog";

vi.mock("../services/transfer-service", () => ({
  fetchTransfer: vi.fn(),
}));

const backup: BackupFile = {
  format: "chatter-desk-backup",
  version: 2,
  exportedAt: "2026-12-14T10:00:00.000Z",
  data: {
    scripts: [],
    categories: [],
    fans: [],
    usageEvents: [],
    scriptFanUses: [],
    flows: [],
    flowSteps: [],
    emojiPins: [],
  },
};

describe("TransferReceiveDialog", () => {
  it("rejects a code that is not 8 characters", async () => {
    const user = userEvent.setup();
    render(
      <TransferReceiveDialog open onClose={vi.fn()} onReady={vi.fn()} />,
    );

    await user.type(screen.getByLabelText(/transfer code/i), "ABC");
    await user.click(screen.getByRole("button", { name: "Continue" }));

    expect(
      screen.getByText("Enter the 8-character transfer code."),
    ).toBeInTheDocument();
  });

  it("hands a fetched transfer to the caller", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onReady = vi.fn();
    vi.mocked(fetchTransfer).mockResolvedValue({
      backup,
      expiresAt: "2026-12-14T10:10:00.000Z",
      recordCount: 0,
    });

    render(
      <TransferReceiveDialog open onClose={onClose} onReady={onReady} />,
    );

    await user.type(screen.getByLabelText(/transfer code/i), "ABCD-EFGH");
    await user.click(screen.getByRole("button", { name: "Continue" }));

    await waitFor(() =>
      expect(onReady).toHaveBeenCalledWith({
        backup,
        expiresAt: "2026-12-14T10:10:00.000Z",
        recordCount: 0,
        code: "ABCDEFGH",
      }),
    );
    expect(onClose).toHaveBeenCalled();
  });
});
