import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { db } from "../../../lib/db/database";
import { createFan } from "../../fans/services/fans-service";
import { createCategory, createScript } from "../../scripts/services/scripts-service";
import { ToastProvider } from "../../../components/ui/ToastProvider";
import { RecordUsageDialog } from "./RecordUsageDialog";

beforeEach(async () => {
  await Promise.all([
    db.usageEvents.clear(),
    db.scripts.clear(),
    db.fans.clear(),
    db.categories.clear(),
  ]);
});

function renderDialog(props: Parameters<typeof RecordUsageDialog>[0]) {
  return render(
    <ToastProvider>
      <RecordUsageDialog {...props} />
    </ToastProvider>,
  );
}

describe("RecordUsageDialog", () => {
  it("records an original use for a preset fan after choosing a script", async () => {
    const user = userEvent.setup();
    const fan = await createFan({ displayName: "NightOwl", note: null });
    const script = await createScript({
      text: "Hey there, are you free tonight?",
      categoryId: null,
      subcategory: null,
      tags: [],
    });
    const onClose = vi.fn();

    renderDialog({ preset: { fan }, onClose });

    const search = screen.getByRole("searchbox", { name: "Find the script used" });
    await user.type(search, "free tonight");
    await user.click(
      await screen.findByRole("button", { name: /Hey there, are you free tonight/ }),
    );

    await user.click(screen.getByRole("button", { name: /Record as used/ }));

    await waitFor(async () => {
      expect(await db.usageEvents.count()).toBe(1);
    });
    const event = await db.usageEvents.toCollection().first();
    expect(event?.fanId).toBe(fan.id);
    expect(event?.scriptId).toBe(script.id);
    expect(event?.usageType).toBe("original");
    expect(event?.textSnapshot).toBe("Hey there, are you free tonight?");
    expect(event?.categoryId).toBeNull();
    expect(onClose).toHaveBeenCalled();
    expect(await screen.findByText("Usage recorded for NightOwl.")).toBeInTheDocument();
  });

  it("filters the script picker by category and searches tags", async () => {
    const user = userEvent.setup();
    const category = await createCategory({ name: "Openers" });
    await createScript({
      text: "Hey there, are you free tonight?",
      categoryId: category.id,
      subcategory: "First",
      tags: ["warm"],
    });
    await createScript({
      text: "Something else entirely",
      categoryId: null,
      subcategory: null,
      tags: [],
    });

    renderDialog({ onClose: vi.fn() });

    // Wait until the picker actually has scripts to filter.
    expect(
      await screen.findByRole("button", { name: /Something else entirely/ }),
    ).toBeInTheDocument();

    const filter = screen.getByRole("combobox", { name: "Filter by category" });
    await user.selectOptions(filter, screen.getByRole("option", { name: /Openers/ }));

    expect(
      await screen.findByRole("button", { name: /Hey there, are you free tonight/ }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Something else entirely/ }),
    ).not.toBeInTheDocument();

    await user.selectOptions(
      filter,
      screen.getByRole("option", { name: /All categories/ }),
    );

    const search = screen.getByRole("searchbox", { name: "Find the script used" });
    await user.type(search, "warm");

    expect(
      await screen.findByRole("button", { name: /Hey there, are you free tonight/ }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Something else entirely/ }),
    ).not.toBeInTheDocument();
  });

  it("creates a fan alias inline for a custom message", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    renderDialog({ onClose });

    const fanSearch = screen.getByRole("searchbox", { name: "Find or create a fan" });
    await user.type(fanSearch, "NewFan");
    await user.click(await screen.findByRole("button", { name: /Add.*NewFan/ }));

    await user.click(
      screen.getByRole("button", { name: /Record a custom message instead/ }),
    );
    await user.type(
      screen.getByRole("textbox", { name: /Custom message used/ }),
      "  A custom note just for them.  ",
    );
    await user.click(screen.getByRole("button", { name: /Record as used/ }));

    await waitFor(async () => {
      expect(await db.usageEvents.count()).toBe(1);
    });
    const fan = await db.fans.toCollection().first();
    const event = await db.usageEvents.toCollection().first();
    expect(fan?.displayName).toBe("NewFan");
    expect(event?.fanId).toBe(fan?.id);
    expect(event?.scriptId).toBeNull();
    expect(event?.categoryId).toBeNull();
    expect(event?.categoryName).toBeNull();
    expect(event?.usageType).toBe("custom");
    expect(event?.textSnapshot).toBe("A custom note just for them.");
    expect(onClose).toHaveBeenCalled();
  });

  it("records the same use for multiple fans", async () => {
    const user = userEvent.setup();
    const alpha = await createFan({ displayName: "Alpha", note: null });
    const bravo = await createFan({ displayName: "Bravo", note: null });
    const onClose = vi.fn();

    renderDialog({ onClose });

    const fanSearch = screen.getByRole("searchbox", { name: "Find or create a fan" });
    await user.type(fanSearch, "Alpha");
    await user.click(await screen.findByRole("button", { name: /^Alpha/ }));
    await user.type(fanSearch, "Bravo");
    await user.click(await screen.findByRole("button", { name: /^Bravo/ }));

    await user.click(
      screen.getByRole("button", { name: /Record a custom message instead/ }),
    );
    await user.type(
      screen.getByRole("textbox", { name: /Custom message used/ }),
      "One custom message for both.",
    );
    await user.click(screen.getByRole("button", { name: /Record as used/ }));

    await waitFor(async () => {
      expect(await db.usageEvents.count()).toBe(2);
    });
    const events = await db.usageEvents.toArray();
    expect(events.map((event) => event.fanId).sort()).toEqual([alpha.id, bravo.id].sort());
    expect(new Set(events.map((event) => event.textSnapshot))).toEqual(
      new Set(["One custom message for both."]),
    );
    expect(await screen.findByText("Usage recorded for 2 fans.")).toBeInTheDocument();
    expect(onClose).toHaveBeenCalled();
  });

  it("hides already selected fans from the result list", async () => {
    const user = userEvent.setup();
    await createFan({ displayName: "Alpha", note: null });
    await createFan({ displayName: "Bravo", note: null });

    renderDialog({ onClose: vi.fn() });

    const fanSearch = screen.getByRole("searchbox", { name: "Find or create a fan" });
    await user.type(fanSearch, "a");
    expect(await screen.findByRole("button", { name: /^Alpha/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Bravo/ })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^Alpha/ }));
    await user.type(fanSearch, "a");

    expect(screen.queryByRole("button", { name: /^Alpha/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Bravo/ })).toBeInTheDocument();
    expect(screen.getByText("Alpha")).toBeInTheDocument();
  });

  it("lists every fan instead of capping the result rows", async () => {
    for (const name of ["Fan1", "Fan2", "Fan3", "Fan4", "Fan5", "Fan6", "Fan7"]) {
      await createFan({ displayName: name, note: null });
    }

    renderDialog({ onClose: vi.fn() });

    for (const name of ["Fan1", "Fan2", "Fan3", "Fan4", "Fan5", "Fan6", "Fan7"]) {
      expect(
        await screen.findByRole("button", { name: new RegExp(`^${name}`) }),
      ).toBeInTheDocument();
    }
  });

  it("prefills edited text from the source and keeps the rewrite", async () => {
    const user = userEvent.setup();
    const fan = await createFan({ displayName: "NightOwl", note: null });
    const script = await createScript({
      text: "The base script text.",
      categoryId: null,
      subcategory: null,
      tags: [],
    });

    renderDialog({ preset: { fan, script }, onClose: vi.fn() });

    await user.click(screen.getByRole("button", { name: /Edit before recording/ }));
    const edited = screen.getByRole("textbox", { name: /Message used/ });
    expect(edited).toHaveValue("The base script text.");

    await user.clear(edited);
    await user.type(edited, "My deliberate rewrite.");
    expect(edited).toHaveValue("My deliberate rewrite.");

    await user.click(screen.getByRole("button", { name: /Record as used/ }));
    await waitFor(async () => {
      expect(await db.usageEvents.count()).toBe(1);
    });
    const event = await db.usageEvents.toCollection().first();
    expect(event?.usageType).toBe("edited");
    expect(event?.textSnapshot).toBe("My deliberate rewrite.");
  });

  it("warns before discarding a changed preset fan", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const firstFan = await createFan({ displayName: "Alpha", note: null });
    const secondFan = await createFan({ displayName: "Bravo", note: null });
    const script = await createScript({
      text: "A script that stays selected.",
      categoryId: null,
      subcategory: null,
      tags: [],
    });

    renderDialog({ preset: { fan: firstFan, script }, onClose });

    await user.click(screen.getByRole("button", { name: "Remove Alpha" }));
    await user.click(await screen.findByRole("button", { name: /^Bravo/ }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(await screen.findByRole("button", { name: "Discard" })).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(secondFan.id).not.toBe(firstFan.id);
    expect(await db.usageEvents.count()).toBe(0);
  });

  it("warns before discarding a changed preset script", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const fan = await createFan({ displayName: "NightOwl", note: null });
    await createScript({
      text: "The first script selected in the preset.",
      categoryId: null,
      subcategory: null,
      tags: [],
    });
    const secondScript = await createScript({
      text: "The second script for the dirty check.",
      categoryId: null,
      subcategory: null,
      tags: [],
    });

    renderDialog({
      preset: { fan, script: secondScript },
      onClose,
    });

    const changeScript = screen.getByRole("button", { name: "Change" });
    await user.click(changeScript);
    await user.type(
      screen.getByRole("searchbox", { name: "Find the script used" }),
      "first script",
    );
    await user.click(
      await screen.findByRole("button", { name: /The first script selected/ }),
    );
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(await screen.findByRole("button", { name: "Discard" })).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(await db.usageEvents.count()).toBe(0);
  });

  it("does not record anything when the dialog is discarded", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    renderDialog({ onClose });

    await user.click(
      screen.getByRole("button", { name: /Record a custom message instead/ }),
    );
    await user.type(
      screen.getByRole("textbox", { name: /Custom message used/ }),
      "Draft that should not be saved.",
    );
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(await screen.findByRole("button", { name: "Discard" }));

    expect(onClose).toHaveBeenCalled();
    expect(await db.usageEvents.count()).toBe(0);
    expect(await db.fans.count()).toBe(0);
  });
});
